#Requires -Version 7.2
param([string[]]$Modules=@('gateway','order','product','product2','user'))
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
foreach($name in $Modules){
  if($name -notin 'gateway','order','product','product2','user'){throw 'Unknown module'}
  if(!(Test-Path ".runtime/$name.pid")){continue}
  $processId=[int](Get-Content ".runtime/$name.pid")
  $jvm=Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
  if(!$jvm){continue}
  $module=$name.TrimEnd('2')
  $jar=Join-Path (Get-Location) "backend\$module\target\$module-0.1.0.jar"
  if($jvm.Name -ne 'java.exe' -or !$jvm.CommandLine.Contains($jar)){throw "Unrecognized process $processId"}
  Stop-Process -Id $processId
  Write-Output "Stopped $name"
}
