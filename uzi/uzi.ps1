# Uzi Server Control: cluster side, node pinning, the port-forward to the gate and the Tailscale Funnel
# usage: uzi up [-Local] | stop | down | status | open | admin-password
param(
  [Parameter(Position = 0)][ValidateSet('up', 'stop', 'down', 'status', 'open', 'admin-password', 'forward')][string]$Command = 'status',
  [string]$Url = 'http://localhost:5173/Terminal.html',
  # down without asking
  [switch]$Yes,
  # up without opening the game to the internet
  [switch]$Local
)

$here = $PSScriptRoot
$context = 'docker-desktop'
$ns = 'uzi'
$port = 7070
# the gate's players-only door, the one the Funnel serves
$publicPort = 7071
$runDir = Join-Path $env:TEMP 'uzi-server-control'
$pidFile = Join-Path $runDir 'port-forward.pid'
$logFile = Join-Path $runDir 'port-forward.log'
$servers = @('made-in-heaven', 'epitaph', 'c-moon', 'holy-diver')

$kubectl = (Get-Command kubectl.exe -ErrorAction SilentlyContinue).Source
if (-not $kubectl) { $kubectl = Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin\kubectl.exe' }
$tailscale = (Get-Command tailscale.exe -ErrorAction SilentlyContinue).Source
if (-not $tailscale -and (Test-Path (Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'))) { $tailscale = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe' }

# kubectl against the Docker Desktop cluster
function Invoke-Kube { & $kubectl --context $context @args }

function Write-Step($text) { Write-Host "uzi: $text" -ForegroundColor Green }
function Write-Bad($text) { Write-Host "uzi: $text" -ForegroundColor Red }

# Gate health JSON, or $null when nothing answers on the port
function Get-Health {
  try { Invoke-RestMethod -Uri "http://localhost:$port/api/health" -TimeoutSec 3 } catch { $null }
}

# The watchdog process id, when it is still running
function Get-ForwardPid {
  if (-not (Test-Path $pidFile)) { return $null }
  $id = [int](Get-Content -Path $pidFile -TotalCount 1)
  if (Get-Process -Id $id -ErrorAction SilentlyContinue) { return $id }
  return $null
}

function Stop-Forward {
  $id = Get-ForwardPid
  if ($id) {
    & taskkill.exe /PID $id /T /F | Out-Null
    Write-Step "port-forward stopped (pid $id)"
  }
  if (Test-Path $pidFile) { Remove-Item -Path $pidFile -Force }
}

function Start-Forward {
  Stop-Forward
  New-Item -ItemType Directory -Force -Path $runDir | Out-Null
  $psArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "`"$PSCommandPath`"", 'forward')
  $p = Start-Process -FilePath 'powershell.exe' -ArgumentList $psArgs -WindowStyle Hidden -PassThru
  [IO.File]::WriteAllText($pidFile, "$($p.Id)")
  Write-Step "port-forward watchdog started (pid $($p.Id)): localhost:$port and :$publicPort -> svc/uzi-gate"
}

# 16 hex characters that change when any pod file changes
function Get-CodeHash([string]$Dir) {
  $list = (Get-ChildItem -Path $Dir -File | Sort-Object Name | ForEach-Object { "$($_.Name)=$((Get-FileHash -Path $_.FullName -Algorithm SHA256).Hash)" }) -join ';'
  $sha = [Security.Cryptography.SHA256]::Create()
  try { $bytes = $sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($list)) } finally { $sha.Dispose() }
  return (-join ($bytes | ForEach-Object { $_.ToString('X2') })).Substring(0, 16)
}

# The admin password state from the gate: unset, retired, set, or $null when the gate cannot be asked
function Get-AdminStatus {
  $s = & $kubectl --context $context -n $ns exec deploy/uzi-gate -c gate -- node --disable-warning=ExperimentalWarning /app/admin.js status 2>$null
  if ($LASTEXITCODE -ne 0) { return $null }
  return "$s".Trim()
}

# Asks twice in hidden prompts, then hands the password to the gate on stdin only
function Set-AdminPassword {
  $first = Read-Host 'new admin password for darkxwolf17 (8 to 128 characters)' -AsSecureString
  $again = Read-Host 'the same again' -AsSecureString
  $plain = ConvertFrom-Secret $first
  if ($plain -cne (ConvertFrom-Secret $again)) { Write-Bad 'the two do not match; nothing changed'; return }
  if ($plain.Length -lt 8) { Write-Bad 'too short: at least 8 characters; nothing changed'; return }
  $prev = $OutputEncoding
  $OutputEncoding = New-Object Text.UTF8Encoding $false
  try {
    $out = $plain | & $kubectl --context $context -n $ns exec -i deploy/uzi-gate -c gate -- node --disable-warning=ExperimentalWarning /app/admin.js set 2>&1
  } finally {
    $OutputEncoding = $prev
    $plain = $null
  }
  if ($LASTEXITCODE -eq 0) { Write-Step 'admin password set; the admin''s old sessions are ended' } else { Write-Bad "not set: $(($out | ForEach-Object { "$_" }) -join ' ')" }
}

# A SecureString as plain text, for the one hand-over to the gate
function ConvertFrom-Secret($secure) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}

# Runs tailscale with a time limit; a Funnel that is not enabled yet waits for a browser
function Invoke-Tailscale([string[]]$TsArgs, [int]$Seconds = 20) {
  New-Item -ItemType Directory -Force -Path $runDir | Out-Null
  $out = Join-Path $runDir 'tailscale.out'
  $err = Join-Path $runDir 'tailscale.err'
  $p = Start-Process -FilePath $tailscale -ArgumentList $TsArgs -NoNewWindow -PassThru -RedirectStandardOutput $out -RedirectStandardError $err
  $done = $p.WaitForExit($Seconds * 1000)
  if (-not $done) { & taskkill.exe /PID $p.Id /T /F | Out-Null }
  $text = ((Get-Content -Path $out, $err -ErrorAction SilentlyContinue) -join "`n").Trim()
  return [pscustomobject]@{ ok = ($done -and $p.ExitCode -eq 0); timedOut = (-not $done); text = $text }
}

# This machine's Funnel address, from tailscale status
function Get-PublicUrl {
  try {
    $dns = ((& $tailscale status --json | Out-String | ConvertFrom-Json).Self.DNSName).TrimEnd('.')
    if ($dns) { return "https://$dns" }
  } catch { }
  return $null
}

function Close-Funnel {
  if (-not $tailscale) { return }
  $r = Invoke-Tailscale @('funnel', '--https=443', 'off') 10
  if ($r.ok) { Write-Step 'Funnel closed: the game is off the internet' }
}

# Opens the Funnel to the players-only door when the admin password is set; returns the address or $null
function Open-Funnel {
  if ($Local) { Close-Funnel; Write-Step 'kept local (-Local): the game is not on the internet'; return $null }
  $status = Get-AdminStatus
  if ($status -ne 'set') {
    $why = if ($status) { "the admin password is $status" } else { 'the gate could not be asked about the admin password' }
    Write-Bad "$why; run uzi admin-password, then uzi up. The game stays local until then."
    Close-Funnel
    return $null
  }
  if (-not $tailscale) {
    Write-Bad 'Tailscale is not installed: the game stays local. Install it from tailscale.com, sign in, and turn on HTTPS and Funnel.'
    return $null
  }
  $r = Invoke-Tailscale @('funnel', '--bg', "$publicPort")
  if (-not $r.ok) {
    Write-Bad "tailscale funnel did not open$(if ($r.timedOut) { ' in time' }): $($r.text)"
    Write-Bad 'if it shows a link, open it to turn on Funnel for this machine, then run uzi up again'
    return $null
  }
  $public = Get-PublicUrl
  Write-Step "public: $public  (players only; kick and stop work only from this PC)"
  $gateFile = Join-Path (Split-Path $here) 'src\uzi\public-gate.js'
  if ($public -and (Test-Path $gateFile) -and -not (Select-String -Path $gateFile -SimpleMatch "'$public'" -Quiet)) {
    Write-Bad "the Terminal on the web site does not know this address yet: set PUBLIC_GATE in src\uzi\public-gate.js to '$public' and redeploy the site"
  }
  return $public
}

# host.json for the gate: this PC's adapter and the public address
function Write-HostInfo($net, $public) {
  $info = if ($net) { $net } else { [ordered]@{} }
  $info['public'] = $public
  New-Item -ItemType Directory -Force -Path $runDir | Out-Null
  $file = Join-Path $runDir 'host.json'
  [IO.File]::WriteAllText($file, ($info | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $false))
  return (Set-ConfigMap 'uzi-host' "host.json=$file")
}

# This PC's main adapter: the one that holds the default route
function Get-HostNet {
  $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue |
    Where-Object { (Get-NetAdapter -InterfaceIndex $_.ifIndex -ErrorAction SilentlyContinue).Status -eq 'Up' } |
    Sort-Object RouteMetric | Select-Object -First 1
  if (-not $route) { return $null }
  $ip = Get-NetIPAddress -InterfaceIndex $route.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Select-Object -First 1
  $nic = Get-NetAdapter -InterfaceIndex $route.ifIndex -ErrorAction SilentlyContinue
  if (-not $ip -or -not $nic) { return $null }
  [ordered]@{ ip = $ip.IPAddress; mac = $nic.MacAddress; adapter = $nic.Name; at = (Get-Date).ToUniversalTime().ToString('o') }
}

# Replaces a ConfigMap from files; kubectl reads the files itself
function Set-ConfigMap($name, $from) {
  Invoke-Kube -n $ns delete configmap $name --ignore-not-found | Out-Null
  Invoke-Kube -n $ns create configmap $name "--from-file=$from" | Out-Null
  return $LASTEXITCODE -eq 0
}

# Pins each server to its own node: control plane first, then the workers by name
function Set-NodeLabels {
  $names = @(Invoke-Kube get nodes -o 'jsonpath={.items[*].metadata.name}') -join ' ' -split '\s+' | Where-Object { $_ }
  $ordered = @($names | Where-Object { $_ -like '*control-plane*' } | Sort-Object) + @($names | Where-Object { $_ -notlike '*control-plane*' } | Sort-Object)
  if ($ordered.Count -lt $servers.Count) {
    Write-Bad "needs $($servers.Count) nodes, found $($ordered.Count). Docker Desktop > Settings > Kubernetes: kind, $($servers.Count) nodes."
    return $false
  }
  for ($i = 0; $i -lt $servers.Count; $i++) {
    Invoke-Kube label node $ordered[$i] "uzi/server=$($servers[$i])" --overwrite | Out-Null
    Write-Step "$($servers[$i]) -> node $($ordered[$i])"
  }
  return $true
}

function Invoke-Up {
  Invoke-Kube get nodes -o name 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Bad "Kubernetes is not running. Turn it on in Docker Desktop > Settings > Kubernetes."
    exit 1
  }
  if (-not (Set-NodeLabels)) { exit 1 }
  Invoke-Kube apply -f (Join-Path $here 'k8s\uzi.yaml') | Out-Null
  if ($LASTEXITCODE -ne 0) { Write-Bad 'kubectl apply failed'; exit 1 }

  $pods = Join-Path $here 'pods'
  $hash = Get-CodeHash $pods
  $had = Invoke-Kube -n $ns get configmap uzi-code -o 'jsonpath={.metadata.annotations.uzi-hash}' 2>$null
  if ($had -ne $hash) {
    if (-not (Set-ConfigMap 'uzi-code' $pods)) { Write-Bad 'could not store the pod code'; exit 1 }
    Invoke-Kube -n $ns annotate configmap uzi-code "uzi-hash=$hash" --overwrite | Out-Null
    if ($had) {
      Invoke-Kube -n $ns rollout restart deployment | Out-Null
      Write-Step 'pod code changed: restarting the pods'
    } else { Write-Step 'pod code stored' }
  }

  $net = Get-HostNet
  if (-not $net) { Write-Bad 'could not read this PC adapter; players on this PC will show 127.0.0.1 and no MAC' }
  if ((Write-HostInfo $net $null) -and $net) { Write-Step "this PC: $($net.ip) $($net.mac) ($($net.adapter))" }

  foreach ($d in @('uzi-gate') + $servers) {
    Invoke-Kube -n $ns rollout status "deployment/$d" --timeout=240s | Out-Null
    if ($LASTEXITCODE -eq 0) { Write-Step "$d ready" } else { Write-Bad "$d is not ready yet" }
  }

  Start-Forward
  for ($i = 0; $i -lt 30; $i++) {
    $h = Get-Health
    if ($h) { break }
    Start-Sleep -Seconds 1
  }
  if ($h) {
    Write-Step "gate answering on http://localhost:$port : $($h.kubelet.ready)/$($h.kubelet.total) kubelets Ready"
    $public = Open-Funnel
    if ($public) { Write-HostInfo $net $public | Out-Null }
    Write-Step "Uzi Server Control: log in as the admin in the Terminal ($Url) and run uzi.bat"
  } else { Write-Bad "gate not answering on localhost:$port; see $logFile" }
}

function Invoke-Down {
  if (-not $Yes) {
    Write-Bad 'down deletes the namespace and its volume: the accounts database and every registered player go with it'
    if ((Read-Host 'type yes to go on') -ne 'yes') { Write-Step 'nothing deleted'; return }
  }
  Close-Funnel
  Stop-Forward
  Invoke-Kube delete -f (Join-Path $here 'k8s\uzi.yaml') --ignore-not-found --wait=false | Out-Null
  Invoke-Kube label nodes --all uzi/server- | Out-Null
  Write-Step 'namespace uzi deleted with its accounts database, node labels removed'
}

function Show-Status {
  Invoke-Kube get nodes -L uzi/server
  Invoke-Kube -n $ns get pods -o wide
  $id = Get-ForwardPid
  if ($id) { Write-Step "port-forward watchdog running (pid $id)" } else { Write-Bad 'port-forward not running' }
  $h = Get-Health
  if ($h) { Write-Step "gate: online=$($h.ok), $($h.kubelet.ready)/$($h.kubelet.total) kubelets Ready" } else { Write-Bad "gate: no answer on localhost:$port" }
  $admin = Get-AdminStatus
  if ($admin -eq 'set') { Write-Step 'admin password: set' } elseif ($admin) { Write-Bad "admin password: $admin (run uzi admin-password)" }
  if (-not $tailscale) { Write-Bad 'Tailscale: not installed; the game is local only' }
  else {
    $r = Invoke-Tailscale @('funnel', 'status') 10
    Write-Step "Tailscale Funnel ($(Get-PublicUrl)):"
    Write-Host $r.text
  }
}

switch ($Command) {
  'up' { Invoke-Up }
  'stop' { Close-Funnel; Stop-Forward; Write-Step 'cluster left running; players now see offline' }
  'down' { Invoke-Down }
  'status' { Show-Status }
  'open' { Start-Process $Url }
  'admin-password' { Set-AdminPassword }
  'forward' {
    New-Item -ItemType Directory -Force -Path $runDir | Out-Null
    while ($true) {
      & $kubectl --context $context -n $ns port-forward svc/uzi-gate "${port}:7070" "${publicPort}:7071" 2>&1 | Out-File -FilePath $logFile -Append -Encoding utf8
      Start-Sleep -Seconds 2
    }
  }
}
