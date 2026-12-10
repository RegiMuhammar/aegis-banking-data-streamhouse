<#
.SYNOPSIS
    Aegis Banking Data Streamhouse — Windows PowerShell Helper CLI
.EXAMPLE
    .\scripts\dev.ps1 up
    .\scripts\dev.ps1 health
    .\scripts\dev.ps1 logs flink-jobmanager
    .\scripts\dev.ps1 down
#>

param(
    [Parameter(Position = 0)]
    [ValidateSet("up", "down", "status", "health", "logs", "reset", "fetch-ref", "seed", "verify-phase1", "deploy-flink", "verify-phase2", "deploy-iceberg", "verify-phase3", "backend", "verify-phase4", "frontend", "test")]
    [string]$Command = "status",

    [Parameter(Position = 1)]
    [string]$Service = ""
)

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Push-Location $ProjectRoot

try {
    switch ($Command) {
        "up" {
            Write-Host "Starting Aegis Banking Data Streamhouse infrastructure..." -ForegroundColor Cyan
            docker compose up -d --build
            if ($LASTEXITCODE -eq 0) {
                Write-Host "`nServices started! Run '.\scripts\dev.ps1 health' to verify endpoints." -ForegroundColor Green
            }
        }
        "down" {
            Write-Host "Stopping Aegis Streamhouse containers..." -ForegroundColor Yellow
            docker compose down
        }
        "reset" {
            Write-Host "WARNING: Removing containers AND all local volumes..." -ForegroundColor Red
            docker compose down -v
        }
        "status" {
            docker compose ps
        }
        "logs" {
            if ($Service) {
                docker compose logs -f --tail=100 $Service
            } else {
                docker compose logs -f --tail=50
            }
        }
        "fetch-ref" {
            python ".\scripts\fetch_reference_data.py"
        }
        "seed" {
            Push-Location ".\backend"
            try { & ".\.venv\Scripts\python.exe" -m app.seeder } finally { Pop-Location }
        }
        "verify-phase1" {
            & ".\backend\.venv\Scripts\python.exe" ".\backend\scripts\verify_phase1.py"
        }
        "deploy-flink" {
            Write-Host "Submitting Flink SQL Streamhouse Fraud Engine..." -ForegroundColor Cyan
            docker exec aegis-flink-jobmanager /opt/flink/bin/sql-client.sh -f /opt/flink/sql/streamhouse_pipeline.sql
        }
        "verify-phase2" {
            & ".\backend\.venv\Scripts\python.exe" ".\backend\scripts\verify_phase2.py"
        }
        "deploy-iceberg" {
            Write-Host "Submitting Flink SQL Iceberg Cold Sink (Tableflow)..." -ForegroundColor Cyan
            docker exec aegis-flink-jobmanager /opt/flink/bin/sql-client.sh -f /opt/flink/sql/iceberg_cold_sink.sql
        }
        "verify-phase3" {
            & ".\backend\.venv\Scripts\python.exe" ".\backend\scripts\verify_phase3.py"
        }
        "backend" {
            Write-Host "Starting Aegis FastAPI Backend on http://localhost:8000 ..." -ForegroundColor Cyan
            Push-Location ".\backend"
            try { & ".\.venv\Scripts\uvicorn.exe" app.main:app --host 0.0.0.0 --port 8000 --reload } finally { Pop-Location }
        }
        "verify-phase4" {
            & ".\backend\.venv\Scripts\python.exe" ".\backend\scripts\verify_phase4.py"
        }
        "frontend" {
            Write-Host "Starting Aegis Next.js Risk Desk on http://localhost:3000 ..." -ForegroundColor Cyan
            Push-Location ".\frontend"
            try { npm run dev } finally { Pop-Location }
        }
        "test" {
            Write-Host "Running automated E2E pytest suite..." -ForegroundColor Cyan
            & ".\backend\.venv\Scripts\pytest.exe" -v ".\tests\test_streamhouse_e2e.py"
        }
        "health" {
            Write-Host "`n=== Aegis Streamhouse Health Check ===" -ForegroundColor Cyan
            $checks = @(
                @{ Name = "Redpanda Console UI";   Url = "http://localhost:8080" },
                @{ Name = "Redpanda Schema Reg";   Url = "http://localhost:18081/subjects" },
                @{ Name = "Debezium CDC Health";   Url = "http://localhost:8083/q/health/live" },
                @{ Name = "Flink JobManager UI";   Url = "http://localhost:8081/overview" },
                @{ Name = "ClickHouse Hot HTTP";   Url = "http://localhost:8123/ping" },
                @{ Name = "MinIO S3 Health";       Url = "http://localhost:9002/minio/health/live" },
                @{ Name = "Iceberg REST Catalog";  Url = "http://localhost:8181/v1/config" }
            )
            foreach ($c in $checks) {
                try {
                    $resp = Invoke-WebRequest -Uri $c.Url -UseBasicParsing -TimeoutSec 5
                    Write-Host ("[OK  {0}] {1,-24} -> {2}" -f $resp.StatusCode, $c.Name, $c.Url) -ForegroundColor Green
                } catch {
                    Write-Host ("[FAIL   ] {0,-24} -> {1}" -f $c.Name, $c.Url) -ForegroundColor Red
                }
            }
            Write-Host ""
        }
    }
} finally {
    Pop-Location
}
