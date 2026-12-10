@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\Backend\local-server.ps1" start
set "result=%errorlevel%"
if "%result%"=="0" (
    start "" "http://127.0.0.1:5000/"
) else (
    pause
)
exit /b %result%
