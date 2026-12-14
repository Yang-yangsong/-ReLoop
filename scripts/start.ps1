#Requires -Version 7.2
param([switch]$SecondProduct,[string[]]$Modules=@('user','product','order','gateway'))
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$run=(Resolve-Path .runtime).Path
$c=Get-Content "$run/secrets.json" -Raw | ConvertFrom-Json
if (Test-Path "$run/nacos-admin.properties") {
  $nacos=Get-Content "$run/nacos-admin.properties" -Raw | ConvertFrom-StringData
  $env:NACOS_USERNAME=$nacos.username
  $env:NACOS_PASSWORD=$nacos.password
}
if (!$env:NACOS_PASSWORD) {throw 'Set NACOS_PASSWORD before startup'}
$ports=@{gateway=8090;user=8091;product=8092;order=8093;product2=8094}
if ($SecondProduct) {$Modules+=@('product2')}
foreach ($name in $Modules) {
  if (!$ports.ContainsKey($name)) {throw 'Invalid service name'}
  $module=$name.TrimEnd('2')
  $port=$ports[$name]
  if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
    Write-Warning "$port in use, skipping $name"
    continue
  }
  $jar=(Resolve-Path "backend/$module/target/$module-0.1.0.jar").Path
  $env:DB_PASSWORD=$c.$module
  $env:ADMIN_PASSWORD=if($name -eq 'user') {$c.admin} else {$null}
  $env:JWT_SECRET=if($name -ne 'gateway') {$c.jwt} else {$null}
  $env:INTERNAL_TOKEN=if($name -ne 'gateway') {$c.internal} else {$null}
  $argsList=@('-Xms48m','-Xmx224m','-XX:ActiveProcessorCount=3',('-Duser.home="'+$run+'"'),'-jar',('"'+$jar+'"'),"--server.port=$port")
  $p=Start-Process -FilePath (Get-Command java.exe).Source -ArgumentList $argsList -WindowStyle Hidden -PassThru -RedirectStandardOutput "$run/$name.log" -RedirectStandardError "$run/$name.err"
  $p.Id | Set-Content "$run/$name.pid"
  Write-Output "$name $port PID $($p.Id)"
}
