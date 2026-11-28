$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
# Look for any entry with "download" or "zip" or "export" in url or response
$hits = $har.log.entries | Where-Object { $_.request.url -match 'download|export|zip|archive|\.tar|\.gz' -or ($_.response.content.text -and $_.response.content.text -match 'downloadUrl|exportUrl|zipUrl') }
$hits.Count
$hits | Select-Object -First 20 | ForEach-Object { $_.request.method + ' ' + $_.request.url }
