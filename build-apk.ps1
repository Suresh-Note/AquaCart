# Standalone interview build. No devices, uploads or deployment are involved.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
. .\project-env.ps1
$url = & node -e "const fs=require('node:fs');const file=fs.existsSync('.env')?require('node:util').parseEnv(fs.readFileSync('.env','utf8')):{};console.log(process.env.EXPO_PUBLIC_API_URL||file.EXPO_PUBLIC_API_URL||'')"
if (-not $url -or $url -notmatch '^https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/?$') {
    throw 'Set EXPO_PUBLIC_API_URL in the root .env to the deployed HTTPS origin before building the standalone APK.'
}
& node check-setup.mjs --android-only
if ($LASTEXITCODE) { throw 'The Android Firebase file is required for push notifications.' }
$env:EXPO_PUBLIC_API_URL = $url.TrimEnd('/')
$env:EXPO_NO_DOTENV = '1'
$env:NODE_ENV = 'production'
$env:EXPO_NO_TELEMETRY = '1'
[Environment]::SetEnvironmentVariable('EXPO_PUBLIC_FIREBASE_EMULATOR_HOST', $null, 'Process')
& node mobile-app/sync-catalog.mjs
if ($LASTEXITCODE) { throw 'Catalog sync failed.' }
Push-Location mobile-app
try {
    if (-not (Test-Path -LiteralPath 'node_modules\expo\bin\cli')) {
        & npm.cmd ci --include=dev --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'Dependency installation failed.' }
    }
    & npm.cmd run typecheck
    if ($LASTEXITCODE) { throw 'Fix the mobile TypeScript errors first.' }
    & node node_modules/expo/bin/cli prebuild --platform android --no-install
    if ($LASTEXITCODE) { throw 'Android prebuild failed.' }
    if (-not (Test-Path -LiteralPath 'android\app\google-services.json')) {
        throw 'Firebase configuration was not included in the native app.'
    }
    Push-Location android
    try {
        & .\gradlew.bat :app:assembleRelease --max-workers=4 --console plain --rerun-tasks
        if ($LASTEXITCODE) { throw 'Gradle could not build the APK.' }
        $apk = 'app\build\outputs\apk\release\app-release.apk'
        $verifier = Get-ChildItem -Path "$env:ANDROID_HOME\build-tools\*\apksigner.bat" |
            Sort-Object FullName -Descending | Select-Object -First 1
        if (-not $verifier) { throw 'Install Android SDK Build-Tools to verify the APK.' }
        & $verifier.FullName verify $apk
        if ($LASTEXITCODE) { throw 'APK signature verification failed.' }
        $hasBundle = 'assets/index.android.bundle' -in @(& jar.exe tf $apk)
        if (-not $hasBundle) { throw 'The standalone JavaScript bundle is missing.' }
        Copy-Item -LiteralPath $apk -Destination (Join-Path $PSScriptRoot 'AquaCart.apk')
        Write-Host "Verified standalone test APK saved at $PSScriptRoot\AquaCart.apk"
    } finally { Pop-Location }
} finally { Pop-Location }
