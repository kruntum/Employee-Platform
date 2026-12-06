#!/usr/bin/env sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
POSTGRES_USER="${POSTGRES_USER:-emp_user}"
POSTGRES_DB="${POSTGRES_DB:-employee_platform}"

mkdir -p "${BACKUP_DIR}"
OUTPUT_FILE="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.dump"

echo "Creating compressed PostgreSQL backup at ${OUTPUT_FILE}..."
docker compose exec -T postgres pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -Fc > "${OUTPUT_FILE}"
echo "Backup complete: ${OUTPUT_FILE}"
