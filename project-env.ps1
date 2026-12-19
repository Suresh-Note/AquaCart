# Configure an AquaCart PowerShell terminal. Add -Install to restore npm dependencies.
param([switch]$Install, [switch]$RunLocal, [switch]$OpenLocalApps, [switch]$UsbPhone, [switch]$PhoneTest)

$ErrorActionPreference = 'Stop'
$javaHome = $env:JAVA_HOME
if (-not $javaHome) {
    $javaHome = Join-Path $env:ProgramFiles 'Android\Android Studio\jbr'
}
$sdkHome = $env:ANDROID_HOME
if (-not $sdkHome) { $sdkHome = $env:ANDROID_SDK_ROOT }
if (-not $sdkHome) { $sdkHome = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }

if (-not (Test-Path -LiteralPath (Join-Path $javaHome 'bin\java.exe'))) {
    throw 'Set JAVA_HOME to a JDK 21 or newer, then run this script again.'
}
if (-not (Test-Path -LiteralPath (Join-Path $sdkHome 'platform-tools\adb.exe'))) {
    throw 'Set ANDROID_HOME to the Android SDK containing platform-tools, then run this script again.'
}
$npm = (Get-Command npm.cmd -CommandType Application).Source
$env:JAVA_HOME = $javaHome
$env:ANDROID_HOME = $sdkHome
$env:ANDROID_SDK_ROOT = $sdkHome
$projectPaths = @(
    (Join-Path $javaHome 'bin')
    (Join-Path $sdkHome 'platform-tools')
    (Join-Path $sdkHome 'emulator')
    (Join-Path $PSScriptRoot 'firebase\node_modules\.bin')
)
$env:Path = ($projectPaths + @($env:Path -split ';' | Where-Object { $_ -and $_ -notin $projectPaths })) -join ';'

if ($PhoneTest) {
    if ($RunLocal -or $OpenLocalApps -or $UsbPhone) { throw 'Choose one run mode.' }
    & node (Join-Path $PSScriptRoot 'check-setup.mjs')
    if ($LASTEXITCODE) { throw 'Complete the native phone setup first. See README.md.' }
    $ports = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
    if (3000 -in $ports -or 8081 -in $ports) { throw 'Stop the existing admin and Metro servers first.' }
}
if ($UsbPhone -or $PhoneTest) {
    $phone = & adb.exe -d get-serialno
    if ($LASTEXITCODE -or -not $phone) {
        throw 'Connect one unlocked Android phone by USB, enable USB debugging and allow this PC.'
    }
    if ($UsbPhone -and -not (& adb.exe -s $phone shell pm path host.exp.exponent)) {
        throw 'Install Expo Go for SDK 54 on the phone from https://expo.dev/go?sdkVersion=54'
    }
}

$commands = @('mobile-app\node_modules\.bin\expo.cmd', 'admin-panel\node_modules\.bin\next.cmd', 'firebase\node_modules\.bin\firebase.cmd')
$missing = ($RunLocal -or $PhoneTest) -and ($commands | Where-Object { -not (Test-Path (Join-Path $PSScriptRoot $_)) })
if ($Install -or $missing) {
    foreach ($package in 'mobile-app', 'admin-panel', 'firebase') {
        Write-Host "Installing $package dependencies"
        Push-Location -LiteralPath (Join-Path $PSScriptRoot $package)
        try {
            & $npm ci --include=dev --prefer-offline --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { throw "npm ci failed for $package (exit $LASTEXITCODE)." }
        } finally {
            Pop-Location
        }
    }
}
Write-Host 'AquaCart environment ready in this terminal.'

if (-not ($RunLocal -or $OpenLocalApps -or $PhoneTest)) { return }
$ProgressPreference = 'SilentlyContinue'
if ($OpenLocalApps) {
    if ($env:GCLOUD_PROJECT -ne 'demo-aquacart' -or $env:FIREBASE_AUTH_EMULATOR_HOST -ne '127.0.0.1:9099' -or $env:FIRESTORE_EMULATOR_HOST -ne '127.0.0.1:8080') {
        throw 'Start the local project with Start-AquaCart.bat.'
    }

    # This demo login is created only in the loopback Auth and Firestore emulators.
    $email = 'admin@aquacart.test'
    $password = 'AquaCartLocal123!'
    $authUrl = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts'
    $login = @{ email = $email; password = $password; returnSecureToken = $true } | ConvertTo-Json
    try {
        $account = Invoke-RestMethod -Method Post -Uri "${authUrl}:signUp?key=demo-key" -ContentType 'application/json' -Body $login
    } catch {
        if ($_.ErrorDetails.Message -notmatch 'EMAIL_EXISTS') { throw }
        $account = Invoke-RestMethod -Method Post -Uri "${authUrl}:signInWithPassword?key=demo-key" -ContentType 'application/json' -Body $login
    }
    $grantUrl = 'http://127.0.0.1:8080/v1/projects/demo-aquacart/databases/(default)/documents/admins/' + $account.localId
    $null = Invoke-RestMethod -Method Patch -Uri $grantUrl -Headers @{Authorization = 'Bearer owner'} -ContentType 'application/json' -Body '{"fields":{"enabled":{"booleanValue":true}}}'

    $env:NEXT_PUBLIC_FIREBASE_EMULATOR_HOST = '127.0.0.1'
    $env:AQUACART_LOCAL_DEMO = '1'
    $env:EXPO_PUBLIC_FIREBASE_EMULATOR_HOST = '127.0.0.1'
    [Environment]::SetEnvironmentVariable('CI', $null, 'Process')
} elseif ($PhoneTest) {
    Write-Host 'Native phone test uses Firebase mobile-app-9ca16 and can send real order notifications.'
    foreach ($name in 'AQUACART_LOCAL_DEMO','FIREBASE_AUTH_EMULATOR_HOST','FIRESTORE_EMULATOR_HOST','NEXT_PUBLIC_FIREBASE_EMULATOR_HOST','EXPO_PUBLIC_FIREBASE_EMULATOR_HOST','CI') {
        [Environment]::SetEnvironmentVariable($name, $null, 'Process')
    }
    $env:EXPO_NO_DOTENV = '1'
    $env:ANDROID_SERIAL = $phone
    foreach ($port in 3000, 8081) {
        & adb.exe -s $phone reverse "tcp:$port" "tcp:$port"
        if ($LASTEXITCODE) { throw "Could not forward phone port $port." }
    }
}
$dashboard = 'http://127.0.0.1:3000'
$env:EXPO_PUBLIC_API_URL = $dashboard
$logs = Join-Path $PSScriptRoot '.firebase\launcher-logs'
$null = [IO.Directory]::CreateDirectory($logs)

function Start-LocalServer($name, $folder, $nodeArgs) {
    Write-Host "Starting $name..."
    $server = Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList $nodeArgs -WorkingDirectory (Join-Path $PSScriptRoot $folder) -WindowStyle Hidden -PassThru -RedirectStandardOutput "$logs\$name.log" -RedirectStandardError "$logs\$name-error.log"
    if ($OpenLocalApps) {
        # Keep a per-workspace record so we never stop a server just because it owns a port.
        @{ owner = $PID; id = $server.Id; started = $server.StartTime.ToFileTimeUtc().ToString() } |
            ConvertTo-Json | Set-Content -LiteralPath "$logs\$name.json"
    }
    return $server
}
function Find-RunningEmulator($avd) {
    foreach ($line in (& adb.exe devices)) {
        if ($line -notmatch '^(emulator-\d+)\s+device\b') { continue }
        $serial = $Matches[1]
        if ($avd -in @(& adb.exe -s $serial emu avd name 2>$null)) { return $serial }
    }
}
function Start-AndroidDevice {
    $devices = @(& emulator.exe -list-avds | Where-Object { $_.Trim() })
    if (-not $devices) { throw 'Create an Android virtual device in Android Studio, then relaunch AquaCart.' }
    $avd = if ('AquaCart_API_34' -in $devices) { 'AquaCart_API_34' } else { $devices[0] }
    $serial = Find-RunningEmulator $avd
    if (-not $serial) {
        Write-Host "Cold-starting Android emulator $avd with software graphics..."
        # A pending report from a prior shutdown can block this launch before ADB starts.
        $emulatorArgs = @('-avd', $avd, '-gpu', 'software', '-no-snapshot', '-crash-report-mode', 'disabled')
        $deviceProcess = Start-Process -FilePath (Get-Command emulator.exe).Source -ArgumentList $emulatorArgs -WindowStyle Normal -PassThru -RedirectStandardOutput "$logs\Emulator.log" -RedirectStandardError "$logs\Emulator-error.log"
    }
    $deadline = (Get-Date).AddMinutes(4)
    do {
        if (-not $serial) { $serial = Find-RunningEmulator $avd }
        if ($serial -and ((& adb.exe -s $serial shell getprop sys.boot_completed 2>$null) -eq '1')) { break }
        if (($deviceProcess -and $deviceProcess.HasExited) -or (Get-Date) -gt $deadline) { throw "Android emulator $avd failed to boot. Check its window for a startup prompt and see the emulator logs in $logs." }
        Start-Sleep -Seconds 2
    } while ($true)
    return $serial
}
function Connect-AndroidDevice($serial) {
    foreach ($port in 3000, 8080, 8081, 9099) {
        & adb.exe -s $serial reverse "tcp:$port" "tcp:$port" | Out-Null
        if ($LASTEXITCODE) { throw "Could not connect Android port $port to this computer." }
    }
}
function Wait-LocalServer($server, $name, $url, $readyMessage) {
    $deadline = (Get-Date).AddMinutes(4)
    while (-not $server.HasExited -and (Get-Date) -lt $deadline) {
        if ($readyMessage -and -not (Select-String -LiteralPath "$logs\$name.log" -SimpleMatch $readyMessage -Quiet)) {
            Start-Sleep -Seconds 1
            continue
        }
        try {
            $reply = Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3
            if ($reply.StatusCode -eq 200) { return }
        } catch { Start-Sleep -Seconds 1 }
    }
    Get-Content "$logs\$name-error.log" -Tail 10
    throw "$name did not start. See $logs\$name.log"
}

function Open-LocalAndroid($serial) {
    if (-not $UsbPhone) {
        & adb.exe -s $serial shell input keyevent KEYCODE_WAKEUP
        & adb.exe -s $serial shell wm dismiss-keyguard
    }
    & adb.exe -s $serial shell am start -W -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent
    if ($LASTEXITCODE) { throw 'Could not open AquaCart in Expo Go.' }
}

function Get-DemoServer($name) {
    $path = "$logs\$name.json"
    if (-not (Test-Path -LiteralPath $path)) { return }
    try {
        $record = Get-Content -Raw -LiteralPath $path | ConvertFrom-Json
        $server = Get-Process -Id $record.id -ErrorAction Stop
        if ($server.ProcessName -ne 'node' -or $server.StartTime.ToFileTimeUtc().ToString() -ne $record.started) { return }
        $info = Get-CimInstance Win32_Process -Filter "ProcessId=$($server.Id)"
        $expected = if ($name -eq 'Admin') { 'node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3000' } else { 'node_modules/expo/bin/cli start --go --localhost --port 8081' }
        if ($info.ParentProcessId -ne $record.owner -or -not $info.CommandLine.Contains($expected)) { return }
        $owner = Get-Process -Id $record.owner -ErrorAction SilentlyContinue
        if ($owner -and $owner.StartTime -le $server.StartTime) { return $server }
        Write-Host "Cleaning up the previous AquaCart $name server..."
        & taskkill.exe /PID $server.Id /T /F | Out-Null
    } catch { return }
}

if ($RunLocal) {
    Set-Location -LiteralPath $PSScriptRoot
    # Hold this handle until Firebase exits. Windows releases it even if the console is closed.
    try {
        $launchLock = [IO.File]::Open("$logs\local.lock", 'OpenOrCreate', 'ReadWrite', 'None')
    } catch [IO.IOException] {
        $launchLock = $null
    }
    $admin = Get-DemoServer 'Admin'
    $mobile = Get-DemoServer 'Android'
    $ports = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
    $busy = @(3000, 8080, 8081, 9099 | Where-Object { $_ -in $ports })
    if ($admin -and $mobile -and 8080 -in $busy -and 9099 -in $busy) {
        Write-Host 'AquaCart is already running. Reopening the dashboard and Android app...'
        Wait-LocalServer $admin 'Admin' "$dashboard/login"
        Wait-LocalServer $mobile 'Android' 'http://127.0.0.1:8081/status'
        Start-Process $dashboard
        $serial = if ($UsbPhone) { $phone } else { Start-AndroidDevice }
        Connect-AndroidDevice $serial
        Open-LocalAndroid $serial
        exit 0
    }
    if (-not $launchLock -or ($admin -and -not $mobile -and 9099 -in $busy)) {
        Write-Host 'AquaCart is already starting or stopping. Check the original launcher window.'
        exit 0
    }
    if ($busy) {
        Write-Host "Ports $($busy -join ', ') are busy. If AquaCart is starting, wait for the original window to finish."
        Write-Host 'Otherwise, stop the conflicting server and try again. No unrelated processes were stopped.'
        exit 1
    }

    $data = '.firebase\local-demo'
    $options = @('--config', 'firebase.json', '--only', 'auth,firestore', '--project', 'demo-aquacart', '--export-on-exit', $data)
    if (Test-Path "$data\firebase-export-metadata.json") { $options += @('--import', $data) }
    Write-Host 'Starting local Firebase. Press Enter in this window after startup to save your demo and stop.'
    $launch = 'powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File project-env.ps1 -OpenLocalApps'
    if ($UsbPhone) { $launch += ' -UsbPhone' }
    try {
        & node 'firebase/node_modules/firebase-tools/lib/bin/firebase.js' emulators:exec @options $launch
    } finally { $launchLock.Dispose() }
    exit $LASTEXITCODE
}

try {
    $admin = Start-LocalServer 'Admin' 'admin-panel' @('node_modules/next/dist/bin/next', 'dev', '--hostname', '127.0.0.1', '--port', '3000')
    Wait-LocalServer $admin 'Admin' "$dashboard/login"
    Start-Process $dashboard
    if ($PhoneTest) {
        Push-Location -LiteralPath (Join-Path $PSScriptRoot 'mobile-app')
        try {
            & node node_modules/expo/bin/cli prebuild --platform android --no-install
            if ($LASTEXITCODE) { throw 'Could not prepare the Android Firebase configuration.' }
            & node node_modules/expo/bin/cli run:android --device
            if ($LASTEXITCODE) { throw 'Android build or launch failed.' }
            $null = Read-Host 'Press Enter when finished to stop the local admin server'
        } finally { Pop-Location }
        return
    }
    Write-Host "`nAdmin dashboard: $dashboard`nLocal admin email: $email`nLocal admin password: $password"
    Write-Host "Starting the Android app. Logs: $logs"
    $serial = if ($UsbPhone) { $phone } else { Start-AndroidDevice }
    Connect-AndroidDevice $serial
    $env:ANDROID_SERIAL = $serial
    $expoArgs = @('node_modules/expo/bin/cli', 'start', '--go', '--localhost', '--port', '8081')
    $readyMessage = $null
    if (-not (& adb.exe -s $serial shell pm path host.exp.exponent)) {
        $expoArgs += '--android' # Let Expo install the compatible Android client on a new emulator.
        $readyMessage = 'Waiting on http'
    }
    $mobile = Start-LocalServer 'Android' 'mobile-app' $expoArgs
    Wait-LocalServer $mobile 'Android' 'http://127.0.0.1:8081/status' $readyMessage
    Open-LocalAndroid $serial
    $null = Read-Host 'Keep this window open. Press Enter to save local data and stop AquaCart'
} finally {
    # Leave the interactive Android device running when development servers stop.
    if ($mobile -and -not $mobile.HasExited) { $mobile.Kill() }
    if ($admin -and -not $admin.HasExited) { & taskkill.exe /PID $admin.Id /T /F | Out-Null }
}
