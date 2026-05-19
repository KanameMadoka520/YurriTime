$ErrorActionPreference = "Stop"

param(
  [string]$TargetDir,
  [switch]$Mirror
)

function Require-Command([string]$Name, [string]$Help) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Missing command: $Name" -ForegroundColor Red
    Write-Host $Help
    throw "Missing command: $Name"
  }
}

if (-not $TargetDir) {
  Require-Command "node" "Install Node.js 20+ first: https://nodejs.org/"

  $arguments = @((Join-Path $PSScriptRoot "sync-local-yurritime.mjs"))

  if ($Mirror) {
    $arguments += "--mirror"
  }

  & node @arguments
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) {
    throw "sync-local-yurritime.mjs failed with exit code $exitCode"
  }
  exit 0
}

$sourceDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$targetDir = [System.IO.Path]::GetFullPath($TargetDir)

if ($sourceDir -eq $targetDir) {
  throw "源目录和目标目录相同，无需同步。"
}

if (-not (Test-Path -Path $targetDir)) {
  New-Item -ItemType Directory -Path $targetDir | Out-Null
}

$excludeDirs = @(
  ".git",
  "node_modules",
  "dist",
  "coverage",
  ".planning",
  "data",
  "tmp",
  "temp"
)

$excludeFiles = @(
  ".env",
  ".env.local",
  ".env.development.local",
  ".env.test.local",
  ".env.production.local",
  "start.log"
)

$robocopyArgs = @(
  $sourceDir,
  $targetDir,
  "/E",
  "/NFL",
  "/NDL",
  "/NJH",
  "/NJS",
  "/NP",
  "/R:1",
  "/W:1"
)

if ($Mirror) {
  $robocopyArgs += "/MIR"
}

if ($excludeDirs.Count -gt 0) {
  $robocopyArgs += "/XD"
  $robocopyArgs += $excludeDirs
}

if ($excludeFiles.Count -gt 0) {
  $robocopyArgs += "/XF"
  $robocopyArgs += $excludeFiles
}

Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "  YurriTime - Sync Local Folder" -ForegroundColor Cyan
Write-Host "  Source: $sourceDir" -ForegroundColor Cyan
Write-Host "  Target: $targetDir" -ForegroundColor Cyan
Write-Host "  Mode:   $(if ($Mirror) { 'Mirror' } else { 'Copy/Update' })" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host ""

& robocopy @robocopyArgs
$exitCode = $LASTEXITCODE

if ($exitCode -ge 8) {
  throw "robocopy 同步失败，退出码：$exitCode"
}

Write-Host ""
Write-Host "[INFO] 同步完成。robocopy 退出码：$exitCode" -ForegroundColor Green
Write-Host "[INFO] 已排除：$($excludeDirs -join ', ') / $($excludeFiles -join ', ')" -ForegroundColor Gray
