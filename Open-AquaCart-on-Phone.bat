@echo off
setlocal
title Open AquaCart on Android phone
cd /d "%~dp0" || exit /b 1
set "adbTool=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if defined ANDROID_HOME set "adbTool=%ANDROID_HOME%\platform-tools\adb.exe"
if not exist "%adbTool%" set "adbTool=adb.exe"

"%adbTool%" -d get-state >nul 2>&1
if errorlevel 1 (
    echo Connect one unlocked Android phone using a USB data cable.
    echo Enable USB debugging and tap Allow on the phone, then run this file again.
    goto :failed
)
powershell.exe -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:8081/status' -TimeoutSec 3; if ($r.Content -notmatch 'packager-status:running') { exit 1 }; $ports = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port; foreach ($p in 3000,8080,9099) { if ($p -notin $ports) { exit 1 } } } catch { exit 1 }"
if errorlevel 1 (
    powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File ".\project-env.ps1" -RunLocal -UsbPhone
    if not errorlevel 1 exit /b 0
    goto :failed
)
"%adbTool%" -d shell pm path host.exp.exponent | findstr /b "package:" >nul
if errorlevel 1 (
    echo Install Expo Go for SDK 54 on your phone from https://expo.dev/go?sdkVersion=54
    goto :failed
)
for %%P in (3000 8080 8081 9099) do (
    "%adbTool%" -d reverse tcp:%%P tcp:%%P || goto :failed
)
"%adbTool%" -d shell am start -W -a android.intent.action.VIEW -d exp://127.0.0.1:8081 -p host.exp.exponent || goto :failed
exit /b 0

:failed
pause
exit /b 1
