import fs from 'node:fs/promises';
import path from 'node:path';
import { ReplitClient } from './Replit.ts';

interface ReplNode {
  id: string;
  title?: string;
  slug?: string;
  url?: string;
  [key: string]: unknown;
}

async function main() {
  const client = new ReplitClient();
  await client.ensureDir(client.archiveDir);
  await client.ensureDir(path.join(client.archiveDir, 'raw'));
  await client.ensureDir(path.join(client.archiveDir, 'repls'));

  const manifest: Record<string, unknown> = {
    startedAt: new Date().toISOString(),
    archiveDir: client.archiveDir,
    baseUrl: client.baseUrl,
    graphqlUrl: client.graphqlUrl,
    dryRun: client.dryRun,
    steps: [],
    repls: [],
    errors: [],
  };

  const pushStep = async (step: Record<string, unknown>) => {
    (manifest.steps as Record<string, unknown>[]).push(step);
    await client.writeRawJson('manifest.partial.json', manifest);
  };

  try {
    const currentUser = await client.getCurrentUserRaw();
    await pushStep({ type: 'currentUser', ok: currentUser.ok, status: currentUser.status, rawPath: currentUser.rawPath });

    const allRepls: ReplNode[] = [];
    let after: string | null = null;
    let page = 0;
    while (true) {
      page += 1;
      const res = await client.getCurrentUserReplsRaw(after, 24);
      await pushStep({ type: 'currentUserReplsPage', page, after, ok: res.ok, status: res.status, rawPath: res.rawPath });
      if (!res.ok) throw new Error(`CurrentUserRepls failed: status ${res.status}`);

      const payload: any = res.responseJson;
      const items: ReplNode[] = payload?.data?.currentUser?.repls?.items ?? [];
      const pageInfo = payload?.data?.currentUser?.repls?.pageInfo ?? {};
      allRepls.push(...items);
      const hasNext = Boolean(pageInfo?.hasNextPage);
      const nextCursor = pageInfo?.nextCursor ?? null;
      if (!hasNext || !nextCursor || items.length === 0) break;
      after = nextCursor;
    }

    const deduped = dedupeById(allRepls);
    await client.writeRawJson('raw/repls-index.json', deduped);
    await pushStep({ type: 'replsIndexed', count: deduped.length });

    for (const [i, repl] of deduped.entries()) {
      const replId = repl.id;
      const slug = typeof repl.slug === 'string' ? repl.slug : `repl-${replId}`;
      const dir = path.join('repls', client.sanitizeSegment(`${slug}__${replId}`));
      await client.ensureDir(path.join(client.archiveDir, dir));
      await client.writeRawJson(path.join(dir, 'repl.json'), repl);

      const entry: Record<string, unknown> = {
        index: i,
        id: replId,
        slug,
        title: repl.title,
        dir,
        metadata: null,
        files: null,
        errors: [],
      };

      try {
        const meta = await client.getReplConnectionMetadataRaw(replId);
        entry.metadata = { ok: meta.ok, status: meta.status, rawPath: meta.rawPath };
        await client.writeRawJson(path.join(dir, 'connection-metadata.raw-pointer.json'), entry.metadata);
      } catch (err) {
        (entry.errors as unknown[]).push({ step: 'metadata', message: String(err) });
      }

      // File content download is intentionally deferred until we confirm a safe, read-only path.
      // The HAR shows spock websocket tokens; no direct REST download endpoint was observed.
      entry.files = { status: 'deferred', reason: 'No confirmed read-only file download endpoint in HAR; avoid guessing mutating/spock protocols.' };

      (manifest.repls as Record<string, unknown>[]).push(entry);
      await client.writeRawJson('manifest.partial.json', manifest);
      console.log(`[${i + 1}/${deduped.length}] indexed ${slug} (${replId})`);
    }

    manifest.finishedAt = new Date().toISOString();
    manifest.status = 'completed_inventory';
    await client.writeRawJson('manifest.json', manifest);
    await fs.rm(path.join(client.archiveDir, 'manifest.partial.json'), { force: true });
    console.log(`Done. Indexed ${deduped.length} repls. Manifest: ${path.join(client.archiveDir, 'manifest.json')}`);
    console.log('File contents were not downloaded because no safe read-only endpoint was confirmed from HAR.');
  } catch (err) {
    (manifest.errors as unknown[]).push({ message: String(err), stack: err instanceof Error ? err.stack : undefined });
    manifest.finishedAt = new Date().toISOString();
    manifest.status = 'failed';
    await client.writeRawJson('manifest.failed.json', manifest);
    console.error(err);
    process.exitCode = 1;
  }
}

function dedupeById(repls: ReplNode[]): ReplNode[] {
  const seen = new Set<string>();
  const out: ReplNode[] = [];
  for (const r of repls) {
    if (!r?.id || seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out;
}

main();
