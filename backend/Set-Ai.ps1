# Run in a local PowerShell window. Do not pass keys as arguments.
param([string]$Model = "deepseek-v4-flash")
$ErrorActionPreference = 'Stop'
$secret = Read-Host "New REG.Cloud AI key" -AsSecureString
if (!$secret.Length) { throw 'Empty key' }
$key = [System.Net.NetworkCredential]::new('', $secret).Password.Trim()
try {
    try {
        $catalog = Invoke-RestMethod -Uri 'https://ai.reg.cloud/v1/models' -Headers @{Authorization="Bearer $key"} -MaximumRedirection 0 -TimeoutSec 20
    } catch { throw 'Cannot load REG.Cloud AI model catalog. Check the key and network.' }
    if ($Model -notin $catalog.data.id) {
        $catalog.data.id | Sort-Object
        $Model = Read-Host 'Choose an exact model ID from the list'
        if ($Model -notin $catalog.data.id) { throw 'Unknown model ID' }
    }
    $file=Join-Path (Split-Path $PSScriptRoot -Parent) '.env'
    $lines=if(Test-Path $file){Get-Content $file}
    $lines=@($lines | Where-Object { $_ -notmatch '^\s*(API_KEY|AI_MODEL)\s*=' })
    $lines+="API_KEY=$key"
    $lines+="AI_MODEL=$Model"
    [IO.File]::WriteAllLines($file,[string[]]$lines,[Text.UTF8Encoding]::new($false))
    Write-Output "Model configured: $Model. Reload Stenory."
} finally {
    $key = $null
    $secret.Dispose()
}
