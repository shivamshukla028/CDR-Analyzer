# CEREBRO — CDR & IPDR Analysis Platform
# Windows PowerShell Installer
# Run: .\install.ps1
# Requires: PowerShell 5.1+ or PowerShell Core 7+

$ErrorActionPreference = "Stop"

function Write-Green($msg) { Write-Host "  $msg" -ForegroundColor Green }
function Write-Yellow($msg) { Write-Host "  $msg" -ForegroundColor Yellow }
function Write-Red($msg) { Write-Host "  $msg" -ForegroundColor Red }

Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host "  CEREBRO — CDR & IPDR Analysis Platform" -ForegroundColor Cyan
Write-Host "  One-Command Installer (Windows)" -ForegroundColor Cyan
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host ""

# ── Check Node.js ─────────────────────────────────────────────────────────────
try {
  $nodeVer = node --version
  Write-Green "Node.js $nodeVer"
} catch {
  Write-Red "Node.js not found. Download from https://nodejs.org (v20+ required)"
  exit 1
}

# ── Check/Install pnpm ────────────────────────────────────────────────────────
try {
  $pnpmVer = pnpm --version
  Write-Green "pnpm $pnpmVer"
} catch {
  Write-Yellow "Installing pnpm..."
  npm install -g pnpm
  Write-Green "pnpm installed"
}

# ── Create .env ───────────────────────────────────────────────────────────────
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Green "Created .env from .env.example"
  Write-Host ""

  $dbHost = Read-Host "  PostgreSQL Host     [localhost]"
  if ([string]::IsNullOrWhiteSpace($dbHost)) { $dbHost = "localhost" }
  $dbPort = Read-Host "  PostgreSQL Port     [5432]"
  if ([string]::IsNullOrWhiteSpace($dbPort)) { $dbPort = "5432" }
  $dbUser = Read-Host "  PostgreSQL Username [postgres]"
  if ([string]::IsNullOrWhiteSpace($dbUser)) { $dbUser = "postgres" }
  $dbPass = Read-Host "  PostgreSQL Password" -AsSecureString
  $dbPassPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($dbPass))
  $dbName = Read-Host "  Database name       [cerebro]"
  if ([string]::IsNullOrWhiteSpace($dbName)) { $dbName = "cerebro" }

  $dbUrl = "postgresql://${dbUser}:${dbPassPlain}@${dbHost}:${dbPort}/${dbName}"

  # Try to create the database
  Write-Yellow "Creating database '$dbName'..."
  $env:PGPASSWORD = $dbPassPlain
  try {
    & psql -h $dbHost -p $dbPort -U $dbUser -c "CREATE DATABASE $dbName;" 2>$null
  } catch {
    Write-Yellow "Could not auto-create database — create it manually if needed."
  }

  # Update .env
  $envContent = Get-Content ".env"
  $envContent = $envContent -replace "DATABASE_URL=.*", "DATABASE_URL=$dbUrl"
  $envContent = $envContent -replace "PGHOST=.*", "PGHOST=$dbHost"
  $envContent = $envContent -replace "PGPORT=.*", "PGPORT=$dbPort"
  $envContent = $envContent -replace "PGUSER=.*", "PGUSER=$dbUser"
  $envContent = $envContent -replace "PGPASSWORD=.*", "PGPASSWORD=$dbPassPlain"
  $envContent = $envContent -replace "PGDATABASE=.*", "PGDATABASE=$dbName"
  $envContent | Set-Content ".env"
  Write-Green "DATABASE_URL configured"
} else {
  Write-Green ".env already exists — skipping"
}

# ── Install dependencies ──────────────────────────────────────────────────────
Write-Host ""
Write-Yellow "Installing dependencies..."
pnpm install
Write-Green "Dependencies installed"

# ── Run DB migrations ─────────────────────────────────────────────────────────
Write-Host ""
Write-Yellow "Applying database schema..."
try {
  pnpm --filter "@workspace/db" run push
  Write-Green "Database schema applied"
} catch {
  Write-Red "Database schema failed. Check your DATABASE_URL in .env"
  Write-Host "  After fixing, run: pnpm --filter `"@workspace/db`" run push" -ForegroundColor Yellow
}

# ── Write start.ps1 ───────────────────────────────────────────────────────────
$startScript = @'
# CEREBRO — Start Script
# Run: .\start.ps1

Write-Host "Starting CEREBRO..." -ForegroundColor Cyan

# Load .env
Get-Content ".env" | ForEach-Object {
  if ($_ -match "^\s*([^#][^=]*)=(.*)$") {
    [System.Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
  }
}

Write-Host "Starting API server on :8080..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "pnpm --filter '@workspace/api-server' run dev" -WindowStyle Normal

Start-Sleep -Seconds 2

Write-Host "Starting frontend on :3000..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "pnpm --filter '@workspace/cdr-analyzer' run dev" -WindowStyle Normal

Write-Host ""
Write-Host "CEREBRO is starting up!" -ForegroundColor Green
Write-Host "Open your browser at: http://localhost:3000" -ForegroundColor Green
'@
$startScript | Set-Content "start.ps1"

# ── Done ──────────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Green "Installation complete!"
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host ""
Write-Host "  To start the app:" -ForegroundColor White
Write-Host "    .\start.ps1" -ForegroundColor Yellow
Write-Host ""
Write-Host "  Or manually:" -ForegroundColor White
Write-Host "    Terminal 1: pnpm --filter '@workspace/api-server' run dev" -ForegroundColor Yellow
Write-Host "    Terminal 2: pnpm --filter '@workspace/cdr-analyzer' run dev" -ForegroundColor Yellow
Write-Host ""
Write-Host "  Then open: http://localhost:3000" -ForegroundColor Green
Write-Host ""
