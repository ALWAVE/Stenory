$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$name='stenory-test-'+[Guid]::NewGuid().ToString('N')
$bytes=New-Object byte[] 24
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$env:POSTGRES_PASSWORD=[BitConverter]::ToString($bytes).Replace('-','')
docker run -d --rm --name $name -e POSTGRES_PASSWORD -p 127.0.0.1::5432 postgres:17
if($LASTEXITCODE -ne 0){throw 'Cannot start disposable test database'}
try {
 $port=((docker port $name 5432/tcp) -split ':')[-1]
 for($i=0;$i -lt 30;$i++){
  docker exec $name pg_isready -h 127.0.0.1 -U postgres |Out-Null
  if($LASTEXITCODE -eq 0){break}
  Start-Sleep -Seconds 1
 }
 $env:STENORY_TEST_DB="Host=127.0.0.1;Port=$port;Database=postgres;Username=postgres;Password=$env:POSTGRES_PASSWORD"
 dotnet test Tests -c Release --logger "console;verbosity=normal"
 if($LASTEXITCODE -ne 0){throw 'Tests failed'}
}finally{
 docker stop $name
 $env:STENORY_TEST_DB=$null
 $env:POSTGRES_PASSWORD=$null
}

