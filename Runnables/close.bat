@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\Backend\local-server.ps1" close
set "result=%errorlevel%"
if not "%result%"=="0" pause
exit /b %result%
