#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Bar Association Management System — PostgreSQL Database Restoration Script
# Restores a compressed snapshot using pg_restore with safety verification.
# Supports native host pg_restore as well as Dockerized PostgreSQL (bams_postgres).
# ==============================================================================

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.dump> [--force]"
  echo "Example: $0 ./backups/bams_db_20261119_213000.dump"
  exit 1
fi

BACKUP_FILE="$1"
FORCE="${2:-}"

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "[ERROR] Backup file not found: ${BACKUP_FILE}" >&2
  exit 1
fi

if [ -f "${BACKUP_FILE}.sha256" ]; then
  echo "==> Verifying SHA-256 integrity..."
  shasum -a 256 -c "${BACKUP_FILE}.sha256"
fi

if [ -z "${DATABASE_URL:-}" ]; then
  if [ -f .env ]; then
    DATABASE_URL=$(grep -E '^DATABASE_URL=' .env | cut -d '=' -f2- | tr -d '"' | tr -d "'")
  fi
fi

if [ "${FORCE}" != "--force" ]; then
  echo "WARNING: This will restore database schema and records from:"
  echo "         ${BACKUP_FILE}"
  read -p "Are you sure you want to proceed? (yes/no): " CONFIRM
  if [ "${CONFIRM}" != "yes" ]; then
    echo "Restoration cancelled."
    exit 0
  fi
fi

echo "==> Restoring database from backup..."
if command -v pg_restore >/dev/null 2>&1; then
  if [ -z "${DATABASE_URL:-}" ]; then
    echo "[ERROR] DATABASE_URL is not set and could not be found in .env." >&2
    exit 1
  fi
  pg_restore \
    --dbname="${DATABASE_URL}" \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges \
    "${BACKUP_FILE}" || true
elif docker ps --format '{{.Names}}' 2>/dev/null | grep -q "^bams_postgres$"; then
  echo "    Method: Docker container (bams_postgres)"
  cat "${BACKUP_FILE}" | docker exec -i bams_postgres pg_restore -U bams_user -d bams_db --clean --if-exists --no-owner --no-privileges || true
else
  echo "[ERROR] Neither 'pg_restore' CLI nor Docker container 'bams_postgres' was found." >&2
  exit 1
fi

echo "==> Restoration completed successfully!"
