@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\Backend\local-server.ps1" close
exit /b %errorlevel%
