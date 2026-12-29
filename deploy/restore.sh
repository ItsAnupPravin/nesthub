#!/usr/bin/env bash
# Restore a NestHub SQLite snapshot safely
set -euo pipefail

SNAPSHOT="${1:?Usage: ./deploy/restore.sh <backup.db> [target.db]}"
TARGET="${2:-./data/nesthub.db}"

mkdir -p "$(dirname "$TARGET")"
if [ -f "$TARGET" ]; then
  cp "$TARGET" "${TARGET}.pre-restore.bak"
fi
cp "$SNAPSHOT" "$TARGET"
rm -f "${TARGET}-wal" "${TARGET}-shm"
echo "Restored ${SNAPSHOT} -> ${TARGET}. Restart NestHub to verify."
