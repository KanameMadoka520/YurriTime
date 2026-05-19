$ErrorActionPreference = "Stop"

param(
  [string]$DatabaseUrl
)

Set-Location -Path (Join-Path $PSScriptRoot "..")

function Require-Command([string]$Name, [string]$Help) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Missing command: $Name" -ForegroundColor Red
    Write-Host $Help
    throw "Missing command: $Name"
  }
}

function Read-EnvValue([string]$Key) {
  if ($env:$Key) {
    return $env:$Key
  }

  $envFile = Join-Path (Get-Location) ".env"
  if (-not (Test-Path $envFile)) {
    return $null
  }

  $line = Get-Content $envFile |
    Where-Object { $_ -match "^\s*$Key\s*=" } |
    Select-Object -First 1

  if (-not $line) {
    return $null
  }

  return (($line -split "=", 2)[1]).Trim()
}

try {
  Write-Host ""
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  YurriTime - Safe db:push (Windows PowerShell)" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host ""

  Require-Command "node" "Install Node.js 20+ first: https://nodejs.org/"

  if (Get-Command "corepack" -ErrorAction SilentlyContinue) {
    corepack prepare pnpm@10.4.1 --activate | Out-Null
  }

  Require-Command "pnpm" "Run: corepack enable; corepack prepare pnpm@10.4.1 --activate"

  $databaseUrl = if ($DatabaseUrl) { $DatabaseUrl } else { Read-EnvValue "DATABASE_URL" }
  if (-not $databaseUrl) {
    Write-Host "[ERROR] DATABASE_URL is missing." -ForegroundColor Red
    Write-Host "本地 server 模式不需要执行 db:push。" -ForegroundColor Yellow
    Write-Host "如果你要启用 MySQL，请先在 .env 中配置 DATABASE_URL，或通过 -DatabaseUrl 直接传入。" -ForegroundColor Yellow
    exit 1
  }

  $env:DATABASE_URL = $databaseUrl
  Write-Host "[INFO] DATABASE_URL detected." -ForegroundColor Green
  Write-Host "[INFO] Running pnpm db:push ..." -ForegroundColor Green
  pnpm db:push
} catch {
  Write-Host ""
  Write-Host "[ERROR] db:push failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
