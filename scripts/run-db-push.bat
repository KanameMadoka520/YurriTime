@echo off
setlocal EnableExtensions

cd /d "%~dp0\.."

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] powershell.exe not found.
  echo Please run this on Windows with PowerShell available.
  exit /b 1
)

if "%~1"=="" (
  powershell -ExecutionPolicy Bypass -File "%~dp0run-db-push.ps1"
) else (
  powershell -ExecutionPolicy Bypass -File "%~dp0run-db-push.ps1" -DatabaseUrl "%~1"
)
exit /b %ERRORLEVEL%
