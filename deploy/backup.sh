#!/usr/bin/env bash
# Consistent SQLite backup snapshot for NestHub
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
DB_PATH="${2:-./data/nesthub.db}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_PATH" ".backup '${BACKUP_DIR}/nesthub-${STAMP}.db'"
else
  cp "$DB_PATH" "${BACKUP_DIR}/nesthub-${STAMP}.db"
fi

if [ -d "./uploads" ]; then
  tar -czf "${BACKUP_DIR}/nesthub-uploads-${STAMP}.tar.gz" ./uploads
fi

echo "Backup created in ${BACKUP_DIR} (${STAMP})"
