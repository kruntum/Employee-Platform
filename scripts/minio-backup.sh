#!/usr/bin/env bash
# Backup MinIO private bucket data alongside PostgreSQL backups.
# Usage: ./scripts/minio-backup.sh [output_dir]
set -euo pipefail

OUTPUT_DIR="${1:-./backups/minio}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
TARGET="${OUTPUT_DIR}/minio_data_${TIMESTAMP}.tar.gz"

mkdir -p "${OUTPUT_DIR}"

echo "Creating MinIO data volume archive at ${TARGET}..."
docker run --rm \
  -v employee-platform_minio_data:/data:ro \
  -v "$(cd "${OUTPUT_DIR}" && pwd)":/backup \
  alpine:3.21 \
  tar -czf "/backup/minio_data_${TIMESTAMP}.tar.gz" -C /data .

echo "MinIO backup completed: ${TARGET}"
echo "IMPORTANT: Pair this archive with a PostgreSQL dump from ./scripts/db-backup.sh for consistent restore."
