@echo off
setlocal EnableExtensions

cd /d "%~dp0\.."

if "%~1"=="" (
  echo Usage:
  echo   finalize-local-yurritime.bat "D:\YurriTime"
  echo   finalize-local-yurritime.bat "D:\YurriTime" --mirror
  echo   finalize-local-yurritime.bat "D:\YurriTime" --skip-db-push
  echo   finalize-local-yurritime.bat "D:\YurriTime" --database-url "mysql://root:password@127.0.0.1:3306/yurritime"
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] node.exe not found.
  echo Please install Node.js 20+ first: https://nodejs.org/
  exit /b 1
)

set "TARGET_DIR=%~1"
node "%~dp0finalize-local-yurritime.mjs" --target "%TARGET_DIR%" %2 %3 %4 %5 %6 %7 %8 %9
exit /b %ERRORLEVEL%
