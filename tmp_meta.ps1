$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
$e = $har.log.entries | Where-Object { $_.request.url -match 'get_connection_metadata' } | Select-Object -First 1
"REQ headers:"
$e.request.headers | Where-Object { $_.name -match 'cookie|x-requested-with|origin|referer|user-agent|content-type' } | ForEach-Object { "$($_.name): $($_.value.Substring(0,[Math]::Min(40,$_.value.Length)))..." }
"RESP status: $($e.response.status)"
"RESP body:"
$e.response.content.text.Substring(0,[Math]::Min(1200,$e.response.content.text.Length))
