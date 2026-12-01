$ErrorActionPreference = "Stop"
$FrontendDir = Join-Path $PSScriptRoot "frontend"
Set-Location $FrontendDir

Write-Host "Starting VeriGram React Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
npm run dev

