#Requires -Version 7.4
param([switch]$Stop)
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot/.."
$dir = (Resolve-Path .runtime).Path
$jar = Join-Path $PWD 'backend/compact/target/compact/compact-0.1.0-exec.jar'
$web = Join-Path $PWD 'web/scripts/private-preview.mjs'
$url = 'http://127.0.0.1:5173/reloop/'

function Stop-PrivatePreview {
  foreach ($part in 'web','api') {
    $file = "$dir/private-$part.pid"
    if (!(Test-Path $file)) { continue }
    $id = [int](Get-Content $file)
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$id"
    if (!$process) { continue }
    $match = if ($part -eq 'web') { $web } else { $jar }
    if (!$process.CommandLine.Contains($match)) { throw "进程号已被其他程序复用 $id" }
    Stop-Process -Id $id
  }
}
if ($Stop) { Stop-PrivatePreview; return }
if (!(Test-Path $jar)) { throw '请先完成 compact 构建' }
if (Get-NetTCPConnection -State Listen -LocalPort 5173,18091,18092,18093,8091,8092,8093 -ErrorAction SilentlyContinue) {
  throw '预览端口已占用或开发服务正在运行，请勿重复启动'
}
$c = Get-Content "$dir/secrets.json" -Raw | ConvertFrom-Json
$javaArgs = @('-Xmx224m','-XX:ActiveProcessorCount=2','-Djava.awt.headless=true',('-Duser.home="'+$dir+'"'),'-jar',('"'+$jar+'"'))
$vars = @{DB_HOST='127.0.0.1:3306'; DB_USER=$c.user; DB_PRODUCT=$c.product; DB_ORDER=$c.order; ADMIN_PASSWORD=$c.admin; JWT_SECRET=$c.jwt; INTERNAL_TOKEN=$c.internal}
$api = Start-Process -FilePath (Get-Command java.exe).Source -ArgumentList $javaArgs -Environment $vars -PassThru -WindowStyle Hidden -RedirectStandardOutput "$dir/private-api.log" -RedirectStandardError "$dir/private-api.err"
$api.Id | Set-Content "$dir/private-api.pid"
try {
  $ui = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList ('"'+$web+'"') -PassThru -WindowStyle Hidden -RedirectStandardError "$dir/private-web.err" -RedirectStandardOutput "$dir/private-web.log"
  $ui.Id | Set-Content "$dir/private-web.pid"
  for ($i=0; $i -lt 50; $i++) {
    Start-Sleep -Milliseconds 600
    if ($api.HasExited -or $ui.HasExited) { break }
    try {
      $ready = Invoke-WebRequest 'http://127.0.0.1:18093/api/orderssyy' -TimeoutSec 2 -SkipHttpErrorCheck
      if ($ready.StatusCode -ne 401) { continue }
      $r = Invoke-RestMethod "${url}api/categoriessyy" -TimeoutSec 2
      $order = Invoke-WebRequest "${url}api/orderssyy" -TimeoutSec 2 -SkipHttpErrorCheck
      if ($r.code -eq 200 -and $order.StatusCode -eq 401) { Write-Output $url; return }
    } catch { continue }
  }
  throw '启动失败，检查 .runtime/private-api.log 和 private-web.err'
} catch {
  if (!$api.HasExited) { $api.Kill() }
  if ($ui -and !$ui.HasExited) { $ui.Kill() }
  throw
}
