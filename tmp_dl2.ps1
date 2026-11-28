$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
# Search for download/export/zip in any request or response text
$hits = @()
foreach ($e in $har.log.entries) {
  $hay = ($e.request.url + "`n" + ($e.request.postData.text) + "`n" + ($e.response.content.text))
  if ($hay -match 'DownloadRepl|downloadRepl|exportRepl|replZip|downloadZip|download_url|downloadUrl|/download') {
    $hits += $e
  }
}
"count=$($hits.Count)"
$hits | Select-Object -First 20 | ForEach-Object { $_.request.method + ' ' + $_.request.url.Substring(0,[Math]::Min(140,$_.request.url.Length)) }
