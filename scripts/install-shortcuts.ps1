#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$scriptPath = Join-Path $PSScriptRoot 'private-preview.ps1'
$target = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$icons = New-Item -ItemType Directory -Path "$root\.runtime\icons" -Force
$shell = New-Object -ComObject WScript.Shell
Add-Type -AssemblyName System.Drawing

# 将站标的四个色块绘制成桌面图标，关闭入口用方形停止键。
function New-PreviewIcon([string]$path, [bool]$stop) {
  $bitmap = [Drawing.Bitmap]::new(256,256)
  $graphics = [Drawing.Graphics]::FromImage($bitmap)
  $paper = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#fff7e9'))
  $ink = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#192421'))
  $orange = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#eb4b1c'))
  $png = [IO.MemoryStream]::new()
  try {
    $graphics.SmoothingMode = 'AntiAlias'
    if ($stop) {
      $graphics.FillEllipse($ink,4,4,248,248)
      $graphics.FillRectangle($paper,80,80,96,96)
    } else {
      $graphics.FillEllipse($orange,4,4,248,248)
      $graphics.TranslateTransform(53,62)
      $graphics.ScaleTransform(3,3)
      $graphics.FillPolygon($paper,[Drawing.Point[]]@('0,4','30,4','17,19','0,19'))
      $graphics.FillPolygon($paper,[Drawing.Point[]]@('33,4','50,4','50,19','20,19'))
      $graphics.FillRectangle($paper,0,25,17,15)
      $graphics.FillPolygon($paper,[Drawing.Point[]]@('20,25','50,25','50,40','7,40'))
    }
    $bitmap.Save($png,[Drawing.Imaging.ImageFormat]::Png)
    $writer = [IO.BinaryWriter]::new([IO.File]::Create($path))
    try {
      $writer.Write([byte[]]@(0,0,1,0,1,0,0,0,0,0,1,0,32,0))
      $writer.Write([int]$png.Length)
      $writer.Write([int]22)
      $writer.Write($png.ToArray())
    } finally { $writer.Dispose() }
  } finally {
    foreach ($item in $graphics,$bitmap,$paper,$ink,$orange,$png) { $item.Dispose() }
  }
}

foreach ($action in 'open','stop') {
  $stop = $action -eq 'stop'
  $name = if ($stop) { '关闭转场' } else { '打开转场' }
  $file = Join-Path $desktop "$name.lnk"
  $link = $shell.CreateShortcut($file)
  if ((Test-Path -LiteralPath $file) -and !$link.Arguments.Contains($scriptPath)) {
    throw "存在同名快捷方式，已保留原文件 $file"
  }
  $icon = Join-Path $icons.FullName "reloop-$action.ico"
  New-PreviewIcon $icon $stop
  $link.TargetPath = $target
  $link.Arguments = '-NoProfile -NonInteractive -WindowStyle Hidden -File "' + $scriptPath + '" -Desktop'
  if ($stop) { $link.Arguments += ' -Stop' }
  $link.WorkingDirectory = $root
  $link.Description = "$name · TAKE TWO 本机预览"
  $link.IconLocation = "$icon,0"
  $link.Save()
  Write-Output $file
}
