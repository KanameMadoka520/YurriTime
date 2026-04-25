@echo off
setlocal EnableExtensions

rem ============================================================
rem YurriTime - Windows starter (Batch)
rem - Keeps things minimal and delegates to PowerShell script
rem - Default port: 18899
rem - Writes logs to start.log (handled by start.ps1)
rem ============================================================

cd /d "%~dp0"

if "%PORT%"=="" set "PORT=18899"

where powershell >nul 2>nul
if errorlevel 1 (
  echo [ERROR] powershell.exe not found.
  echo Please run this in Windows with PowerShell available.
  pause
  exit /b 1
)

rem -NoExit prevents the window from closing immediately on errors.
powershell -NoExit -ExecutionPolicy Bypass -File "%~dp0start.ps1"

rem If PowerShell exits (e.g., user closes it), keep cmd open so user can read.
echo.
echo [INFO] PowerShell exited. Check start.log for details.
pause
exit /b 0

