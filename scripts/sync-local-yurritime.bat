@echo off
setlocal EnableExtensions

cd /d "%~dp0\.."

if "%~1"=="" (
  echo Usage:
  echo   sync-local-yurritime.bat "D:\YurriTime"
  echo   sync-local-yurritime.bat "D:\YurriTime" --mirror
  exit /b 1
)

set "TARGET_DIR=%~1"
set "MIRROR_FLAG="

if /I "%~2"=="--mirror" set "MIRROR_FLAG=-Mirror"

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] powershell.exe not found.
  echo Please run this on Windows with PowerShell available.
  exit /b 1
)

powershell -ExecutionPolicy Bypass -File "%~dp0sync-local-yurritime.ps1" -TargetDir "%TARGET_DIR%" %MIRROR_FLAG%
exit /b %ERRORLEVEL%
