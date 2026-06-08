# Swash LC - Local development startup (Windows, no Docker)
# Prerequisites: Node.js, Python (py), MongoDB, Ollama, Tesseract

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

function Test-Command($name) {
    return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

Write-Host "Checking prerequisites..." -ForegroundColor Cyan

$missing = @()
if (-not (Test-Command node)) { $missing += "Node.js - https://nodejs.org" }
if (-not (Test-Command py)) { $missing += "Python 3.11+ - https://www.python.org/downloads/" }
if (-not (Test-Command mongod) -and -not $env:MONGODB_URI) { $missing += "MongoDB - https://www.mongodb.com/try/download/community OR set MONGODB_URI to MongoDB Atlas" }
if (-not (Test-Command ollama)) { $missing += "Ollama - https://ollama.com/download" }

if ($missing.Count -gt 0) {
    Write-Host "`nMissing prerequisites:" -ForegroundColor Red
    $missing | ForEach-Object { Write-Host "  - $_" }
    Write-Host "`nInstall the above, then re-run this script." -ForegroundColor Yellow
    exit 1
}

# Backend .env
$backendEnv = Join-Path $Root "backend\.env"
if (-not (Test-Path $backendEnv)) {
    Copy-Item (Join-Path $Root "backend\.env.example") $backendEnv
    (Get-Content $backendEnv) -replace 'mongodb://admin:swash_lc_secret@localhost:27017/swash_lc\?authSource=admin', 'mongodb://localhost:27017/swash_lc' | Set-Content $backendEnv
    Write-Host "Created backend/.env (local MongoDB, no auth)" -ForegroundColor Green
}

# AI service venv
$aiDir = Join-Path $Root "ai-service"
$venvPython = Join-Path $aiDir ".venv\Scripts\python.exe"
if (-not (Test-Path $venvPython)) {
    Write-Host "Creating AI service virtual environment..." -ForegroundColor Cyan
    Push-Location $aiDir
    py -m venv .venv
    & .\.venv\Scripts\pip install -r requirements.txt
    Pop-Location
}

Write-Host "`nStarting services in separate windows..." -ForegroundColor Cyan
Write-Host "1. Ensure MongoDB is running (mongod service or Atlas connection in backend/.env)"
Write-Host "2. Ensure Ollama is running: ollama serve"
Write-Host "3. Pull model once: ollama pull qwen2.5:7b"
Write-Host ""

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\ai-service'; .\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; npm run dev"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\backend'; npm run seed"
Start-Sleep -Seconds 3
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$Root\frontend'; npm run dev"

Write-Host "`nApp: http://localhost:3000" -ForegroundColor Green
Write-Host "Login: admin@swashlc.com / Admin@123" -ForegroundColor Green
