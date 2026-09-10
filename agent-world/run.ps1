# Agent World Launcher Script
param (
    [switch]$WithTrigger
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "         AGENT WORLD LAUNCHER          " -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# 0. Clean up any existing instances running on ports 41097 or 4096
Write-Host "[0/3] Cleaning up active background processes..." -ForegroundColor Gray
Get-Process -Name node,opencode -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1

# 1. Start Observer + WebSocket Server in a new window
Write-Host "[1/2] Starting Observer & WebSocket Server (Port 41097)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$scriptDir/observer'; Write-Host '--- AGENT WORLD OBSERVER ---' -ForegroundColor Cyan; node src/observer.mjs"

# 2. Start Web Client Dev Server in a new window
Write-Host "[2/2] Starting React Web Client (Vite)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$scriptDir/web'; Write-Host '--- AGENT WORLD WEB UI ---' -ForegroundColor Cyan; npm run dev"

Write-Host "========================================" -ForegroundColor Green
Write-Host " All services launched successfully!" -ForegroundColor Green
Write-Host " Web UI: http://localhost:5173" -ForegroundColor Green
Write-Host " Just run 'opencode' in ANY terminal - active agents will appear live!" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Green

if ($WithTrigger) {
    Start-Sleep -Seconds 3
    Write-Host "Triggering synthetic test session..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$scriptDir/observer'; Write-Host '--- RUNNING TRIGGER TEST ---' -ForegroundColor Magenta; node src/trigger.mjs"
}
