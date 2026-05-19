$ErrorActionPreference = "Stop"

param(
  [string]$TargetDir,
  [string]$DatabaseUrl,
  [switch]$Mirror,
  [switch]$SkipDbPush
)

Set-Location -Path (Join-Path $PSScriptRoot "..")

function Require-Command([string]$Name, [string]$Help) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Missing command: $Name" -ForegroundColor Red
    Write-Host $Help
    throw "Missing command: $Name"
  }
}

try {
  Write-Host ""
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  YurriTime - Finalize Local Delivery (Windows PowerShell)" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host ""

  Require-Command "node" "Install Node.js 20+ first: https://nodejs.org/"

  $arguments = @((Join-Path $PSScriptRoot "finalize-local-yurritime.mjs"))

  if ($TargetDir) {
    $arguments += "--target"
    $arguments += $TargetDir
  }

  if ($Mirror) {
    $arguments += "--mirror"
  }

  if ($SkipDbPush) {
    $arguments += "--skip-db-push"
  }

  if ($DatabaseUrl) {
    $arguments += "--database-url"
    $arguments += $DatabaseUrl
  }

  & node @arguments
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) {
    throw "finalize-local-yurritime.mjs failed with exit code $exitCode"
  }
} catch {
  Write-Host ""
  Write-Host "[ERROR] finalize local failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
