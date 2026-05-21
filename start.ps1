$ErrorActionPreference = "Stop"

Set-Location -Path $PSScriptRoot

$log = Join-Path $PSScriptRoot "start.log"
try {
  Start-Transcript -Path $log -Append | Out-Null
} catch {
  # transcript is best-effort; continue even if it fails
}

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
    Write-Host "[INFO] Activating pnpm@10.4.1 via corepack ..." -ForegroundColor Gray
    # corepack enable may require admin rights on some installations (Program Files).
    # corepack prepare is enough for this project, so we avoid hard-failing on enable.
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
  } else {
    Write-Host "[WARN] corepack not found; will try existing pnpm." -ForegroundColor Yellow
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

try {
  Write-Host ""
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host "  YurriTime - Dev Startup (Windows PowerShell)" -ForegroundColor Cyan
  Write-Host "  URL: http://localhost:18899/" -ForegroundColor Cyan
  Write-Host "  Log: $log" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
  Write-Host ""

  Require-Command "node" "Install Node.js 20+ first: https://nodejs.org/"

  if (-not $env:PORT) { $env:PORT = "18899" }

  Initialize-Pnpm

  if (-not (Test-Path -Path "node_modules")) {
    Write-Host "[INFO] Installing dependencies (pnpm install) ..." -ForegroundColor Gray
    Invoke-Pnpm install
  }

  Write-Host ""
  Write-Host "[INFO] Starting dev server (pnpm dev) ... PORT=$env:PORT" -ForegroundColor Green
  Write-Host ""

  Invoke-Pnpm dev
} catch {
  Write-Host ""
  Write-Host "[ERROR] Startup failed: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "[ERROR] Check log: $log" -ForegroundColor Red
  Write-Host ""
  Write-Host "Common fixes (Windows):" -ForegroundColor Yellow
  Write-Host "  1) Close editors/terminals using node_modules, then delete node_modules and reinstall." -ForegroundColor Yellow
  Write-Host "  2) If you see EACCES on node_modules, run PowerShell as Administrator and:" -ForegroundColor Yellow
  Write-Host "     takeown /F node_modules /R /D Y" -ForegroundColor Yellow
  Write-Host "     icacls node_modules /grant `"$($env:USERNAME):(OI)(CI)F`" /T" -ForegroundColor Yellow
  Write-Host "     Remove-Item -Recurse -Force node_modules" -ForegroundColor Yellow
  Write-Host "     corepack pnpm install" -ForegroundColor Yellow
  Read-Host "Press Enter to exit"
  exit 1
} finally {
  try { Stop-Transcript | Out-Null } catch {}
}
