#Requires -Version 7.2
# 使用独立的订单实例和不可达的商品地址，不中断正在运行的商品服务。
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot/.."
$run=(Resolve-Path .runtime).Path
$c=Get-Content "$run/secrets.json" -Raw | ConvertFrom-Json
if(Test-Path "$run/nacos-admin.properties"){
  $n=Get-Content "$run/nacos-admin.properties" -Raw | ConvertFrom-StringData
  $env:NACOS_USERNAME=$n.username
  $env:NACOS_PASSWORD=$n.password
}
if (Get-NetTCPConnection -State Listen -LocalPort 18093,18094 -ErrorAction SilentlyContinue){throw 'Test ports occupied'}
$env:DB_PASSWORD=$c.order
$env:JWT_SECRET=$c.jwt
$env:INTERNAL_TOKEN=$c.internal
$orderJar=(Resolve-Path 'backend/order/target/order-0.1.0.jar').Path
$opts=@('-Xmx192m','-XX:ActiveProcessorCount=2',('-Duser.home="'+$run+'"'),'-jar',('"'+$orderJar+'"'),'--server.port=18093','--spring.cloud.nacos.discovery.register-enabled=false','--spring.cloud.openfeign.client.config.reloop-product.url=http://127.0.0.1:18094')
$test=Start-Process (Get-Command java.exe).Source -WindowStyle Hidden -ArgumentList $opts -PassThru -RedirectStandardOutput "$run/fault.log" -RedirectStandardError "$run/fault.err"
try {
  for($i=0;$i -lt 35;$i++){
    if($test.HasExited){throw 'Test order service failed'}
    if(Get-NetTCPConnection -State Listen -LocalPort 18093 -ErrorAction SilentlyContinue){break}
    Start-Sleep -Milliseconds 400
  }
  $auth=@{username='fault_'+[guid]::NewGuid().ToString('N').Substring(0,10);password=[guid]::NewGuid().ToString()} | ConvertTo-Json
  $users='http://127.0.0.1:8090/api/userssyy'
  Invoke-RestMethod "$users/register" -Method Post -ContentType application/json -Body $auth | Out-Null
  $buyer=(Invoke-RestMethod "$users/login" -Method Post -ContentType application/json -Body $auth).data
  $key=[guid]::NewGuid().ToString()
  $headers=@{Authorization="Bearer $($buyer.token)";'Idempotency-Key'=$key}
  $result=Invoke-WebRequest 'http://127.0.0.1:18093/api/orderssyy' -Method Post -ContentType application/json -Headers $headers -Body '{"productId":1}' -SkipHttpErrorCheck
  if($result.StatusCode -ne 503){throw "Unexpected HTTP status $($result.StatusCode)"}
  Write-Output 'Isolated order service returned HTTP 503'
  $env:MYSQL_PWD=$c.order
  $sql="SELECT status FROM trade_order WHERE request_key='$key';"
  for($i=0;$i -lt 48;$i++){
    $state=& 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe' --no-defaults -h '127.0.0.1' -u reloop_order -D reloop_order -N -e $sql
    if($state -eq 'FAILED'){break}
    if($state -ne 'CREATING' -and $state -ne 'CANCELLING'){throw "Invalid state $state"}
    Start-Sleep -Seconds 1
  }
  if($state -ne 'FAILED'){throw 'Recovery did not complete'}
  Write-Output 'Reconciliation verified FAILED in MySQL'
}finally{
  if(!$test.HasExited){Stop-Process -InputObject $test}
  Remove-Item Env:MYSQL_PWD -ErrorAction SilentlyContinue
}
