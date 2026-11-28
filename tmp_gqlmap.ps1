$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
# Unique GraphQL operations with request/response shape hints
$gql = $har.log.entries | Where-Object { $_.request.url -eq 'https://replit.com/graphql' -and $_.request.postData.text }
$ops = foreach ($e in $gql) {
  try {
    $req = $e.request.postData.text | ConvertFrom-Json
    $items = @($req)
    foreach ($r in $items) {
      $resp = $null
      try { $respObj = $e.response.content.text | ConvertFrom-Json; $resp = @($respObj) } catch {}
      [pscustomobject]@{
        op = $r.operationName
        vars = if ($r.variables) { ($r.variables | ConvertTo-Json -Depth 6 -Compress) } else { '' }
        persisted = $r.extensions.persistedQuery.sha256Hash
        hasQuery = [bool]$r.query
        respKeys = if ($resp) { ($resp | ForEach-Object { if ($_.data) { ($_.data.PSObject.Properties.Name -join ',') } } | Select-Object -Unique) -join ';' } else { '' }
      }
    }
  } catch {}
}
$ops | Group-Object op | ForEach-Object { $_.Group | Select-Object -First 1 } | Sort-Object op | Format-Table -AutoSize -Wrap
