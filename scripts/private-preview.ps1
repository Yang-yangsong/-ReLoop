#Requires -Version 5.1
param([switch]$Stop, [switch]$Desktop)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath "$PSScriptRoot/.."
$dir = Join-Path $PWD '.runtime'
$jar = Join-Path $PWD 'backend\compact\target\compact\compact-0.1.0-exec.jar'
$web = Join-Path $PWD 'web\scripts\private-preview.mjs'
$url = 'http://127.0.0.1:5173/reloop/'
$ports = 5173,18091,18092,18093

function Get-PreviewProcess($part) {
  $file = "$dir/private-$part.pid"
  if (!(Test-Path -LiteralPath $file)) { return }
  $id = [int](Get-Content -LiteralPath $file)
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$id"
  if (!$proc -or !$proc.CommandLine) { return }
  $exe = if ($part -eq 'web') { 'node.exe' } else { 'java.exe' }
  $path = if ($part -eq 'web') { $web } else { $jar }
  # 重启后旧 PID 可能已被其他程序使用。
  if ($proc.Name -eq $exe -and $proc.CommandLine.Replace('/','\').Contains('"' + $path + '"')) {
    Get-Process -Id $id -ErrorAction SilentlyContinue
  }
}

function Stop-PreviewProcess($proc) {
  if ($proc -and !$proc.HasExited) {
    $proc.Kill()
    if (!$proc.WaitForExit(10000)) { throw '预览进程未能及时退出。' }
  }
}

function Test-PreviewReady {
  try {
    $page = $client.GetStringAsync($url).GetAwaiter().GetResult()
    if (!$page.Contains('/reloop/assets/')) { return $false }
    $categories = $client.GetStringAsync($url+'api/categoriessyy').GetAwaiter().GetResult() | ConvertFrom-Json
    if ($categories.code -ne 200) { return $false }
    foreach ($path in 'userssyy','orderssyy') {
      $response = $client.GetAsync($url+'api/'+$path).GetAwaiter().GetResult()
      try { if ([int]$response.StatusCode -ne 401) { return $false } }
      finally { $response.Dispose() }
    }
    return $true
  } catch { return $false }
}

function Start-PreviewApi {
  $c = Get-Content -LiteralPath "$dir/secrets.json" -Raw -Encoding UTF8 | ConvertFrom-Json
  $javaArgs = @('-Xmx224m','-XX:ActiveProcessorCount=2','-Djava.awt.headless=true',('-Duser.home="'+$dir+'"'),'-jar',('"'+$jar+'"'))
  $vars = @{DB_HOST='127.0.0.1:3306'; DB_USER=$c.user; DB_PRODUCT=$c.product; DB_ORDER=$c.order; ADMIN_PASSWORD=$c.admin; JWT_SECRET=$c.jwt; INTERNAL_TOKEN=$c.internal}
  # Windows PowerShell 5.1 不支持 Start-Process -Environment。只让 Java 继承这些值。
  $old = @{}
  try {
    foreach ($key in $vars.Keys) {
      $old[$key] = [Environment]::GetEnvironmentVariable($key)
      [Environment]::SetEnvironmentVariable($key,$vars[$key])
    }
    Start-Process -FilePath (Get-Command java.exe).Source -ArgumentList $javaArgs -PassThru -WindowStyle Hidden -RedirectStandardOutput "$dir/private-api.log" -RedirectStandardError "$dir/private-api.err"
  } finally {
    foreach ($key in $old.Keys) { [Environment]::SetEnvironmentVariable($key,$old[$key]) }
  }
}

function Start-PrivatePreview {
  $api = Get-PreviewProcess api
  $ui = Get-PreviewProcess web
  if ($api -and $ui -and (Test-PreviewReady)) { return }
  foreach ($path in $jar,$web,"$dir/secrets.json",'web/dist/index.html','web/node_modules/vite') {
    if (!(Test-Path -LiteralPath $path)) { throw "缺少 $path，请检查本地配置或重新构建预览。" }
  }
  $busy = Get-NetTCPConnection -State Listen -LocalPort ($ports + @(8091,8092,8093)) -ErrorAction SilentlyContinue |
    Where-Object { $_.OwningProcess -notin @($api.Id,$ui.Id) }
  if ($busy) { throw "端口 $($busy.LocalPort -join ', ') 被其他程序占用，请先关闭冲突的服务。" }
  $deadline = [DateTime]::UtcNow.AddSeconds(60)
  while (![Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Where({$_.Port -eq 3306}).Count) {
    if ([DateTime]::UtcNow -gt $deadline) { throw '本机 MySQL 尚未启动，请检查 MySQL84 服务。' }
    Start-Sleep -Milliseconds 500
  }
  Stop-PreviewProcess $ui
  Stop-PreviewProcess $api
  try {
    $api = Start-PreviewApi
    $api.Id | Set-Content "$dir/private-api.pid"
    $ui = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList ('"'+$web+'"') -PassThru -WindowStyle Hidden -RedirectStandardError "$dir/private-web.err" -RedirectStandardOutput "$dir/private-web.log"
    $ui.Id | Set-Content "$dir/private-web.pid"
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    while ([DateTime]::UtcNow -lt $deadline -and !$api.HasExited -and !$ui.HasExited) {
      Start-Sleep -Milliseconds 500
      $listening = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
      if (18093 -in $listening -and (Test-PreviewReady)) { return }
    }
    throw "启动失败，请检查 $dir 下的 private-api.log、private-api.err 和 private-web.err。"
  } catch {
    Stop-PreviewProcess $ui
    Stop-PreviewProcess $api
    throw
  }
}

$lock = [Threading.Mutex]::new($false,'Local\ReLoopPrivatePreview')
$held = $false
try {
  try { $held = $lock.WaitOne(0) } catch [Threading.AbandonedMutexException] { $held = $true }
  if (!$held) {
    if (!$Stop) { return }
    $held = $lock.WaitOne(130000)
    if (!$held) { throw '启动仍在进行中，请稍后再试。' }
  }
  if ($Stop) {
    Stop-PreviewProcess (Get-PreviewProcess web)
    Stop-PreviewProcess (Get-PreviewProcess api)
    return
  }
  Add-Type -AssemblyName System.Net.Http
  $handler = [Net.Http.HttpClientHandler]::new()
  $handler.UseProxy = $false
  $handler.AllowAutoRedirect = $false
  $client = [Net.Http.HttpClient]::new($handler)
  $client.Timeout = [TimeSpan]::FromSeconds(2)
  try { Start-PrivatePreview } finally { $client.Dispose() }
  if ($Desktop) { Start-Process -FilePath $url }
  Write-Output $url
} catch {
  if (!$Desktop) { throw }
  Add-Type -AssemblyName System.Windows.Forms
  [void][Windows.Forms.MessageBox]::Show($_.Exception.Message,'转场 · 本机预览','OK','Warning')
  exit 1
} finally {
  if ($held) { $lock.ReleaseMutex() }
  $lock.Dispose()
}
