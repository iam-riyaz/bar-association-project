#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Bar Association Management System — PostgreSQL Database Backup Script
# Creates a compressed, consistent snapshot using pg_dump with SHA-256 checksum.
# Supports native host pg_dump as well as Dockerized PostgreSQL (bams_postgres).
# ==============================================================================

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/bams_db_${TIMESTAMP}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"

mkdir -p "${BACKUP_DIR}"

if [ -z "${DATABASE_URL:-}" ]; then
  if [ -f .env ]; then
    DATABASE_URL=$(grep -E '^DATABASE_URL=' .env | cut -d '=' -f2- | tr -d '"' | tr -d "'")
  fi
fi

echo "==> Starting database backup..."
echo "    Destination: ${BACKUP_FILE}"

if command -v pg_dump >/dev/null 2>&1; then
  echo "    Method: Native pg_dump"
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "[ERROR] DATABASE_URL is not set and could not be found in .env." >&2
    exit 1
  fi
  pg_dump "${DATABASE_URL}" \
    --format=custom \
    --no-owner \
    --no-privileges \
    --file="${BACKUP_FILE}"
elif docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^bams_postgres$"; then
  echo "    Method: Docker container (bams_postgres)"
  docker exec bams_postgres pg_dump -U bams_user -Fc bams_db > "${BACKUP_FILE}"
else
  echo "[ERROR] Neither 'pg_dump' CLI nor Docker container 'bams_postgres' was found." >&2
  echo "        Please install postgresql-client or ensure the Docker container is running." >&2
  exit 1
fi

echo "==> Computing SHA-256 integrity checksum..."
shasum -a 256 "${BACKUP_FILE}" > "${CHECKSUM_FILE}"

FILESIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "==> Backup completed successfully!"
echo "    File: ${BACKUP_FILE} (${FILESIZE})"
echo "    Checksum: $(cat "${CHECKSUM_FILE}")"
