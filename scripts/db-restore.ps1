param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,
  [string]$PostgresUser = $(if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "emp_user" }),
  [string]$PostgresDb = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "employee_platform" })
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

Write-Host "Restoring $BackupFile into database $PostgresDb..."
Get-Content -Raw -Encoding Byte $BackupFile | docker compose exec -T postgres pg_restore -U $PostgresUser -d $PostgresDb --clean --if-exists
if ($LASTEXITCODE -ne 0) {
  throw "pg_restore failed with exit code $LASTEXITCODE"
}

Write-Host "Restore complete."
