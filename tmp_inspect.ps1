$har = Get-Content -LiteralPath ".\dumps\replit.com.har kut hoern.har" -Raw | ConvertFrom-Json
$entry = $har.log.entries | Where-Object { 
  try { 
    $b = $_.request.postData.text | ConvertFrom-Json
    $b.operationName -eq 'CurrentUserRepls' 
  } catch { $false } 
} | Select-Object -First 1
if (-not $entry) { "no entry"; exit 1 }
$b = $entry.request.postData.text | ConvertFrom-Json
$b | ConvertTo-Json -Depth 20
