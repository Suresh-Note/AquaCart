@echo off
setlocal
title AquaCart - Local development
cd /d "%~dp0" || exit /b 1
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File ".\project-env.ps1" -RunLocal
if not errorlevel 1 exit /b 0
echo.
echo AquaCart could not finish. See the message above.
pause
exit /b 1
