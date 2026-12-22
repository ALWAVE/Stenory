$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
$file=Join-Path (Get-Location) '.env'
$lines=if(Test-Path $file){Get-Content $file}
$password=(($lines | Where-Object { $_ -match '^POSTGRES_PASSWORD=' }) -replace '^POSTGRES_PASSWORD=','')
if (!$password) {
  $bytes=New-Object byte[] 24
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $password=[BitConverter]::ToString($bytes).Replace('-','')
  $lines=@($lines | Where-Object { $_ -notmatch '^POSTGRES_PASSWORD=' }) + "POSTGRES_PASSWORD=$password"
  if(!($lines -match '^API_KEY=')){$lines+='API_KEY='}
  if(!($lines -match '^AI_MODEL=')){$lines+='AI_MODEL=deepseek-v4-flash'}
  [IO.File]::WriteAllLines($file,[string[]]$lines,[Text.UTF8Encoding]::new($false))
}
docker compose up -d --wait db
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL unavailable' }
$env:ConnectionStrings__Stenory="Host=127.0.0.1;Port=15487;Database=stenory;Username=stenory;Password=$password"
$env:ASPNETCORE_ENVIRONMENT='Development'
dotnet run --project backend/Api --no-launch-profile --urls http://127.0.0.1:5187

