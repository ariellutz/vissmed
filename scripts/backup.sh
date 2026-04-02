#!/bin/bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="$BACKUP_DIR/vissmed_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL not set"
  exit 1
fi

echo "Starting backup at $(date)..."
pg_dump "$DATABASE_URL" --no-owner --no-acl --clean --if-exists | gzip > "$BACKUP_FILE"

SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "Backup created: $BACKUP_FILE ($SIZE)"

echo "Cleaning backups older than $RETENTION_DAYS days..."
find "$BACKUP_DIR" -name "vissmed_*.sql.gz" -mtime "+$RETENTION_DAYS" -delete 2>/dev/null || true

REMAINING=$(ls -1 "$BACKUP_DIR"/vissmed_*.sql.gz 2>/dev/null | wc -l)
echo "Backup complete. $REMAINING backup(s) retained."
