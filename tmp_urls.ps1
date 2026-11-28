$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
$urls = $har.log.entries | ForEach-Object { $_.request.url }
$urls | Where-Object { $_ -match 'download|zip|export|files|readFile|writeFile|fs' } | Sort-Object -Unique | Select-Object -First 80
