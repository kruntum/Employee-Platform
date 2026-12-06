param(
  [string]$BackupDir = "./backups",
  [string]$PostgresUser = $(if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "emp_user" }),
  [string]$PostgresDb = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "employee_platform" })
)

$ErrorActionPreference = "Stop"

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outputFile = Join-Path $BackupDir "${PostgresDb}_${timestamp}.dump"

Write-Host "Creating compressed PostgreSQL backup at $outputFile..."
docker compose exec -T postgres pg_dump -U $PostgresUser -d $PostgresDb -Fc > $outputFile
if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed with exit code $LASTEXITCODE"
}

Write-Host "Backup complete: $outputFile"
