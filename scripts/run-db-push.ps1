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

$script:UseCorepackPnpm = $false

function Initialize-Pnpm() {
  if (Get-Command "pnpm" -ErrorAction SilentlyContinue) {
    return
  }

  if (Get-Command "corepack" -ErrorAction SilentlyContinue) {
    try {
      corepack prepare pnpm@10.4.1 --activate | Out-Null
    } catch {
      Write-Host "[WARN] corepack prepare failed; will try corepack pnpm fallback." -ForegroundColor Yellow
    }

    if (Get-Command "pnpm" -ErrorAction SilentlyContinue) {
      return
    }

    try {
      & corepack pnpm --version | Out-Null
      $script:UseCorepackPnpm = $true
      Write-Host "[INFO] Using pnpm via corepack fallback." -ForegroundColor Gray
      return
    } catch {
      Write-Host "[WARN] corepack pnpm fallback is unavailable; will try existing pnpm." -ForegroundColor Yellow
    }
  }

  Require-Command "pnpm" "Run: corepack enable; corepack prepare pnpm@10.4.1 --activate"
}

function Invoke-Pnpm([Parameter(ValueFromRemainingArguments = $true)][string[]]$Arguments) {
  if ($script:UseCorepackPnpm) {
    & corepack pnpm @Arguments
  } else {
    & pnpm @Arguments
  }

  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) {
    throw "pnpm $($Arguments -join ' ') failed with exit code $exitCode"
  }
}

function Read-EnvValue([string]$Key) {
  $envValue = [System.Environment]::GetEnvironmentVariable($Key)
  if ($envValue) {
    return $envValue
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

  Initialize-Pnpm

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
  Invoke-Pnpm db:push
} catch {
  Write-Host ""
  Write-Host "[ERROR] db:push failed: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
