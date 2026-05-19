@echo off
setlocal EnableExtensions

cd /d "%~dp0\.."

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] node.exe not found.
  echo Please install Node.js 20+ first: https://nodejs.org/
  exit /b 1
)

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] powershell.exe not found.
  echo Please run this on Windows with PowerShell available.
  exit /b 1
)

if "%~1"=="" (
  powershell -ExecutionPolicy Bypass -File "%~dp0sync-local-yurritime.ps1"
  exit /b %ERRORLEVEL%
)

if "%~1:~0,2%"=="--" (
  node "%~dp0sync-local-yurritime.mjs" %*
  exit /b %ERRORLEVEL%
)

set "TARGET_DIR=%~1"
set "MIRROR_FLAG="

if /I "%~2"=="--mirror" set "MIRROR_FLAG=-Mirror"

powershell -ExecutionPolicy Bypass -File "%~dp0sync-local-yurritime.ps1" -TargetDir "%TARGET_DIR%" %MIRROR_FLAG%
exit /b %ERRORLEVEL%
