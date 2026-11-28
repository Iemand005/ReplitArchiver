$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
# Non-graphql interesting endpoints
$har.log.entries | ForEach-Object { $_.request.method + ' ' + $_.request.url } |
  Where-Object { $_ -match 'replit\.com/(data|graphql|repl|__repl|download|export|fs|api)|repl.co|replitusercontent|spock|goval' } |
  Where-Object { $_ -notmatch 'cdn\.replit\.com|googleapis\.com/replit/images|prodregistryv2' } |
  Sort-Object -Unique | Select-Object -First 120
