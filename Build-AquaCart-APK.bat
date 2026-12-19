@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title AquaCart - Standalone Android APK
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\build-apk.ps1"
if errorlevel 1 (
    echo Build incomplete. Review the message above.
    pause
    exit /b 1
)
pause
