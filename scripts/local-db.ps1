#Requires -Version 7.2
param([string]$Bin='C:\Program Files\MySQL\MySQL Server 8.4\bin')
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$run=(New-Item .runtime -ItemType Directory -Force).FullName
function New-LocalSecret {
  [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
}
if (!(Test-Path "$run/secrets.json")) {
  @{user=New-LocalSecret;product=New-LocalSecret;order=New-LocalSecret;jwt=New-LocalSecret;internal=New-LocalSecret;admin=New-LocalSecret} | ConvertTo-Json | Set-Content "$run/secrets.json"
}
$c=Get-Content "$run/secrets.json" -Raw | ConvertFrom-Json
$OutputEncoding=[Text.UTF8Encoding]::new($false)
try {
  if (!$env:MYSQL_PWD) {$env:MYSQL_PWD=Read-Host 'MySQL administrator password' -MaskInput}
  $sql=foreach($name in 'user','product','order') {
    $db="reloop_$name"
    if ($c.$name -notmatch '^[A-F0-9]{64}$') {throw 'Invalid local configuration'}
    "CREATE DATABASE IF NOT EXISTS $db CHARACTER SET utf8mb4;"
    "CREATE USER IF NOT EXISTS '$db'@'localhost' IDENTIFIED BY '$($c.$name)';"
    "GRANT SELECT, INSERT, UPDATE, DELETE ON $db.* TO '$db'@'localhost';"
  }
  $sql+=Get-Content database/schema.sql -Raw -Encoding utf8
  $sql+=Get-Content database/mail.sql -Raw -Encoding utf8
  $sql+=Get-Content database/collection.sql -Raw -Encoding utf8
  $sql+=Get-Content database/textbooks.sql -Raw -Encoding utf8
  $sql+=Get-Content database/forum.sql -Raw -Encoding utf8
  $sql+=Get-Content database/social.sql -Raw -Encoding utf8
  $sql+=Get-Content database/admin.sql -Raw -Encoding utf8
  $sql | & "$Bin\mysql.exe" --no-defaults --default-character-set=utf8mb4 -h '127.0.0.1' -P 3306 -u root
  if ($LASTEXITCODE) {throw 'MySQL bootstrap failed'}
  Write-Output 'ReLoop databases initialized'
} finally { Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue }
