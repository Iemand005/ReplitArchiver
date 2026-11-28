$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
$entry = $har.log.entries | Where-Object { $_.request.postData.text -and $_.request.postData.text -match '"operationName":"CurrentUserRepls"' } | Select-Object -First 1
$resp = $entry.response.content.text | ConvertFrom-Json
$resp | ConvertTo-Json -Depth 12 | Select-Object -First 220
