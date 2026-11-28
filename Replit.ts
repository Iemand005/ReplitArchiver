import fs from 'node:fs/promises';
import path from 'node:path';

export interface ReplitClientOptions {
  cookie?: string;
  xRequestedWith?: string;
  userAgent?: string;
  baseUrl?: string;
  graphqlUrl?: string;
  archiveDir?: string;
  dryRun?: boolean;
}

export interface GraphQLRequest {
  operationName?: string;
  query?: string;
  variables?: Record<string, unknown>;
  extensions?: Record<string, unknown>;
}

export interface GraphQLCallResult<T = unknown> {
  ok: boolean;
  status: number;
  headers: Record<string, string>;
  request: GraphQLRequest | GraphQLRequest[];
  responseText: string;
  responseJson?: T;
  rawPath?: string;
}

export interface ArchiveWriteResult {
  path: string;
  bytes: number;
}

const MUTATING_OPERATION_PATTERNS = [
  /^mark/i,
  /^record/i,
  /^track/i,
  /^update/i,
  /^set/i,
  /^create/i,
  /^delete/i,
  /^remove/i,
  /^add/i,
  /^invite/i,
  /^accept/i,
  /^join/i,
  /^leave/i,
  /^fork/i,
  /^publish/i,
  /^deploy/i,
  /^start/i,
  /^stop/i,
  /^run/i,
  /^execute/i,
  /^send/i,
  /^write/i,
  /^edit/i,
  /^sync/i,
  /^import/i,
  /^export/i,
];

export class ReplitClient {
  readonly cookie: string;
  readonly xRequestedWith: string;
  readonly userAgent: string;
  readonly baseUrl: string;
  readonly graphqlUrl: string;
  readonly archiveDir: string;
  readonly dryRun: boolean;

  constructor(options: ReplitClientOptions = {}) {
    this.cookie = options.cookie ?? process.env.REPLIT_COOKIE ?? '';
    this.xRequestedWith = options.xRequestedWith ?? process.env.REPLIT_X_REQUESTED_WITH ?? 'XMLHttpRequest';
    this.userAgent = options.userAgent ?? process.env.REPLIT_USER_AGENT ?? 'ReplitArchiver/1.0';
    this.baseUrl = trimSlash(options.baseUrl ?? process.env.REPLIT_BASE_URL ?? 'https://replit.com');
    this.graphqlUrl = options.graphqlUrl ?? process.env.REPLIT_GRAPHQL_URL ?? `${this.baseUrl}/graphql`;
    this.archiveDir = path.resolve(options.archiveDir ?? process.env.ARCHIVE_DIR ?? './archive');
    this.dryRun = options.dryRun ?? false;
    if (!this.cookie) {
      throw new Error('Missing REPLIT_COOKIE. Put it in .env or pass cookie option.');
    }
  }

  headers(extra: Record<string, string> = {}): Record<string, string> {
    return {
      'accept': 'application/json',
      'content-type': 'application/json',
      'cookie': this.cookie,
      'origin': this.baseUrl,
      'referer': `${this.baseUrl}/`,
      'user-agent': this.userAgent,
      'x-requested-with': this.xRequestedWith,
      ...extra,
    };
  }

  async ensureDir(dir: string): Promise<void> {
    await fs.mkdir(dir, { recursive: true });
  }

  sanitizeSegment(input: string): string {
    const cleaned = input
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/g, '');
    return cleaned.slice(0, 120) || 'unnamed';
  }

  async writeRawJson(relativePath: string, data: unknown): Promise<ArchiveWriteResult> {
    const fullPath = path.join(this.archiveDir, relativePath);
    await this.ensureDir(path.dirname(fullPath));
    const text = JSON.stringify(data, null, 2) + '\n';
    await fs.writeFile(fullPath, text, 'utf8');
    return { path: fullPath, bytes: Buffer.byteLength(text, 'utf8') };
  }

  async writeRawText(relativePath: string, text: string): Promise<ArchiveWriteResult> {
    const fullPath = path.join(this.archiveDir, relativePath);
    await this.ensureDir(path.dirname(fullPath));
    await fs.writeFile(fullPath, text, 'utf8');
    return { path: fullPath, bytes: Buffer.byteLength(text, 'utf8') };
  }

  assertReadOnlyOperation(request: GraphQLRequest | GraphQLRequest[]): void {
    const requests = Array.isArray(request) ? request : [request];
    for (const req of requests) {
      const name = req.operationName ?? '';
      if (!name) continue;
      if (MUTATING_OPERATION_PATTERNS.some((p) => p.test(name))) {
        throw new Error(`Refusing potentially mutating GraphQL operation: ${name}`);
      }
    }
  }

  async graphql<T = unknown>(
    request: GraphQLRequest | GraphQLRequest[],
    opts: { label?: string; allowMutating?: boolean; rawPath?: string } = {},
  ): Promise<GraphQLCallResult<T>> {
    if (!opts.allowMutating) this.assertReadOnlyOperation(request);
    const label = opts.label ?? operationLabel(request);
    const startedAt = new Date().toISOString();
    const body = JSON.stringify(request);

    if (this.dryRun) {
      const rawPath = opts.rawPath ?? this.defaultRawPath(label, startedAt);
      await this.writeRawJson(rawPath, { startedAt, dryRun: true, request });
      return { ok: true, status: 0, headers: {}, request, responseText: '', rawPath: path.join(this.archiveDir, rawPath) };
    }

    const res = await fetch(this.graphqlUrl, {
      method: 'POST',
      headers: this.headers(),
      body,
    });

    const responseText = await res.text();
    let responseJson: T | undefined;
    try { responseJson = JSON.parse(responseText) as T; } catch {}

    const headers: Record<string, string> = {};
    res.headers.forEach((value, key) => { headers[key] = value; });

    const rawPath = opts.rawPath ?? this.defaultRawPath(label, startedAt);
    const fullRawPath = path.join(this.archiveDir, rawPath);
    await this.writeRawJson(rawPath, {
      startedAt,
      finishedAt: new Date().toISOString(),
      label,
      url: this.graphqlUrl,
      status: res.status,
      ok: res.ok,
      request,
      responseHeaders: headers,
      responseJson: responseJson ?? null,
      responseText: responseJson === undefined ? responseText : undefined,
    });

    return { ok: res.ok, status: res.status, headers, request, responseText, responseJson, rawPath: fullRawPath };
  }

  defaultRawPath(label: string, startedAt: string): string {
    const ts = startedAt.replace(/[:.]/g, '-');
    return path.join('raw', 'graphql', `${ts}_${this.sanitizeSegment(label)}.json`);
  }

  async getCurrentUserRaw(): Promise<GraphQLCallResult> {
    return this.graphql({
      operationName: 'CurrentUser',
      query: `query CurrentUser {
        currentUser {
          id username email fullName firstName lastName bio image url isSubscribed
          timeCreated timeUpdated karma roles { id name } teams { id slug name }
          customer { id } personalOrgId
        }
      }`,
      variables: {},
    }, { label: 'CurrentUser' });
  }

  async getCurrentUserReplsRaw(after?: string | null, count = 24): Promise<GraphQLCallResult> {
    const request: GraphQLRequest = {
      operationName: 'CurrentUserRepls',
      variables: {
        input: {
          count,
          ...(after ? { after } : {}),
          sort: { sortType: 'LastOpened', direction: 'Descending', pinnedFirst: true },
        },
      },
      extensions: {
        persistedQuery: {
          version: 1,
          sha256Hash: 'a2b49284b1066c4b394e18c5b5fe01aec19def2955d7b264980edb76c17a3164',
        },
      },
    };
    return this.graphql(request, { label: `CurrentUserRepls_after_${after ?? 'start'}` });
  }

  async getReplDetailsRaw(replId: string): Promise<GraphQLCallResult> {
    const query = `query ReplDetails($id: String!) {
      repl(id: $id) {
        __typename id title slug description url imageUrl iconUrl
        timeCreated timeUpdated lastOpened
        isPrivate isRenamed isAlwaysOn isProjectFork isOwner
        language templateLabel templateUrl
        size powerUpTime lastPublished
        likeCount publicForkCount runCount
        sourceUrl hostedUrl
        owner { __typename ... on User { id username fullName image url } ... on Team { id slug name } }
        user { id username fullName image url }
        org { id slug name }
        folder { id name }
        rootFolder { id }
        config { isServer runCommand buildCommand language }
        templateInfo { label iconUrl imageUrl }
        multiplayers { id username }
        pinnedToProfile
        nixed
        database { __typename }
        deployment { __typename id activeDeployment { __typename id } }
        deployments { __typename id }
        publishedAs { __typename id }
        recentHistory { __typename }
        origin { __typename id url }
        upstream { __typename id url }
        git { __typename url remote remotes { url } }
        domains { __typename id domain }
        customDomains { __typename id domain }
        analytics { __typename }
        roles { __typename id name }
        replAvailabilityStatus { __typename isAvailable }
        currentUserPermissions { __typename }
      }
    }`;
    return this.graphql({ operationName: 'ReplDetails', query, variables: { id: replId } }, { label: `ReplDetails_${replId}` });
  }

  async getReplByUrlRaw(url: string): Promise<GraphQLCallResult> {
    const query = `query ReplByUrl($url: String!) {
      repl(url: $url) {
        __typename id title slug description url
        timeCreated timeUpdated lastOpened isPrivate
        owner { __typename ... on User { id username } ... on Team { id slug } }
      }
    }`;
    return this.graphql({ operationName: 'ReplByUrl', query, variables: { url } }, { label: `ReplByUrl_${this.sanitizeSegment(url)}` });
  }

  async introspectRaw(): Promise<GraphQLCallResult> {
    const query = `query IntrospectionQuery {
      __schema {
        queryType { name }
        mutationType { name }
        types { kind name description }
      }
    }`;
    return this.graphql({ operationName: 'IntrospectionQuery', query, variables: {} }, { label: 'IntrospectionQuery' });
  }

  async getUserProfileRaw(username: string): Promise<GraphQLCallResult> {
    const query = `query UserProfile($username: String!) {
      userByUsername(username: $username) {
        __typename id username fullName firstName lastName bio image url
        isSubscribed timeCreated karma
        roles { id name }
        publicRepls { items { id title slug url isPrivate timeCreated timeUpdated } pageInfo { hasNextPage nextCursor } }
      }
    }`;
    return this.graphql({ operationName: 'UserProfile', query, variables: { username } }, { label: `UserProfile_${username}` });
  }

  async getReplConnectionMetadataRaw(replId: string): Promise<{ status: number; ok: boolean; rawPath: string; responseText: string; responseJson?: unknown }> {
    const url = `${this.baseUrl}/data/repls/${encodeURIComponent(replId)}/get_connection_metadata`;
    const startedAt = new Date().toISOString();
    const res = await fetch(url, {
      method: 'POST',
      headers: this.headers({ 'content-type': 'application/json' }),
      body: JSON.stringify({}),
    });
    const responseText = await res.text();
    let responseJson: unknown;
    try { responseJson = JSON.parse(responseText); } catch {}
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => { headers[k] = v; });
    const rawPath = path.join('raw', 'repl-metadata', `${startedAt.replace(/[:.]/g, '-')}_${this.sanitizeSegment(replId)}.json`);
    const fullRawPath = path.join(this.archiveDir, rawPath);
    await this.writeRawJson(rawPath, {
      startedAt,
      finishedAt: new Date().toISOString(),
      url,
      replId,
      status: res.status,
      ok: res.ok,
      responseHeaders: headers,
      responseJson: responseJson ?? null,
      responseText: responseJson === undefined ? responseText : undefined,
    });
    return { status: res.status, ok: res.ok, rawPath: fullRawPath, responseText, responseJson };
  }

  async rawRequest(label: string, url: string, init: RequestInit = {}, rawSubdir = 'raw/http'): Promise<{ status: number; ok: boolean; rawPath: string; bodyPath?: string; responseText?: string; responseJson?: unknown; headers: Record<string, string> }> {
    const startedAt = new Date().toISOString();
    const res = await fetch(url, init);
    const buf = Buffer.from(await res.arrayBuffer());
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => { headers[k] = v; });
    const ct = (headers['content-type'] || '').toLowerCase();
    const isText = ct.includes('json') || ct.includes('text') || ct.includes('xml') || ct.includes('javascript') || ct.includes('graphql');
    let responseText: string | undefined;
    let responseJson: unknown;
    let bodyPath: string | undefined;
    if (isText) {
      responseText = buf.toString('utf8');
      try { responseJson = JSON.parse(responseText); } catch {}
    } else {
      const ext = extFromContentType(ct) || '.bin';
      const bp = path.join(rawSubdir, `${startedAt.replace(/[:.]/g, '-')}_${this.sanitizeSegment(label)}${ext}`);
      const fullBp = path.join(this.archiveDir, bp);
      await this.ensureDir(path.dirname(fullBp));
      await fs.writeFile(fullBp, buf);
      bodyPath = fullBp;
      // also try to parse as text/json just in case
      const maybeText = buf.toString('utf8');
      try { responseJson = JSON.parse(maybeText); responseText = maybeText; } catch { if (maybeText.length < 20000 && !maybeText.includes('\u0000')) responseText = maybeText; }
    }
    const rawPath = path.join(rawSubdir, `${startedAt.replace(/[:.]/g, '-')}_${this.sanitizeSegment(label)}.json`);
    const fullRawPath = path.join(this.archiveDir, rawPath);
    await this.writeRawJson(rawPath, {
      startedAt,
      finishedAt: new Date().toISOString(),
      label,
      url,
      init: { ...init, headers: redactHeaders(init.headers) },
      status: res.status,
      ok: res.ok,
      responseHeaders: headers,
      contentType: ct,
      bytes: buf.length,
      bodyPath,
      responseJson: responseJson ?? null,
      responseText: responseJson === undefined ? responseText : undefined,
    });
    return { status: res.status, ok: res.ok, rawPath: fullRawPath, bodyPath, responseText, responseJson, headers };
  }
}

function trimSlash(s: string): string {
  return s.replace(/\/+$/, '');
}

function operationLabel(request: GraphQLRequest | GraphQLRequest[]): string {
  if (Array.isArray(request)) return request.map((r) => r.operationName ?? 'unnamed').join('+');
  return request.operationName ?? 'unnamed';
}

function redactHeaders(headers: HeadersInit | undefined): unknown {
  if (!headers) return headers;
  if (headers instanceof Headers) {
    const obj: Record<string, string> = {};
    headers.forEach((v, k) => { obj[k] = k.toLowerCase() === 'cookie' ? '[REDACTED]' : v; });
    return obj;
  }
  if (Array.isArray(headers)) return headers.map(([k, v]) => [k, k.toLowerCase() === 'cookie' ? '[REDACTED]' : v]);
  const obj: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers as Record<string, string>)) obj[k] = k.toLowerCase() === 'cookie' ? '[REDACTED]' : String(v);
  return obj;
}

function extFromContentType(ct: string): string | null {
  if (ct.includes('application/zip')) return '.zip';
  if (ct.includes('application/gzip') || ct.includes('application/x-gzip')) return '.gz';
  if (ct.includes('application/x-tar')) return '.tar';
  if (ct.includes('application/octet-stream')) return '.bin';
  if (ct.includes('text/html')) return '.html';
  if (ct.includes('text/plain')) return '.txt';
  if (ct.includes('application/json')) return '.json';
  return null;
}
