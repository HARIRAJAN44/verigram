$ErrorActionPreference = "Stop"
$BackendDir = Join-Path $PSScriptRoot "backend"
Set-Location $BackendDir

Write-Host "Starting VeriGram Django Backend on http://localhost:8001 ..." -ForegroundColor Cyan
.\.venv\Scripts\python.exe setup_db.py
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8001

