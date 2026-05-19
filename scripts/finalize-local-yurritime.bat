@echo off
setlocal EnableExtensions

cd /d "%~dp0\.."

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] node.exe not found.
  echo Please install Node.js 20+ first: https://nodejs.org/
  exit /b 1
)

if "%~1"=="" (
  node "%~dp0finalize-local-yurritime.mjs"
) else if "%~1:~0,2%"=="--" (
  node "%~dp0finalize-local-yurritime.mjs" %*
) else (
  set "TARGET_DIR=%~1"
  node "%~dp0finalize-local-yurritime.mjs" --target "%TARGET_DIR%" %2 %3 %4 %5 %6 %7 %8 %9
)
exit /b %ERRORLEVEL%
