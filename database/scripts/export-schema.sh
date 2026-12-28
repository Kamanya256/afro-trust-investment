#!/usr/bin/env bash

set -euo pipefail
umask 077

BACKUP_DIR="$HOME/afro-trust-secure-backups/database"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

OUTPUT="$BACKUP_DIR/afro-trust-schema-$STAMP.sql"

echo "========================================"
echo " AFRO TRUST DATABASE SCHEMA EXPORT"
echo "========================================"

read -rp "Supabase database host: " PGHOST
read -rp "Database username: " PGUSER
read -rp "Database port [5432]: " PGPORT

PGPORT="${PGPORT:-5432}"

read -rsp "Database password: " PGPASSWORD
echo

export PGHOST PGUSER PGPORT PGPASSWORD

export PGDATABASE=postgres
export PGSSLMODE=require

trap 'unset PGPASSWORD' EXIT

echo "Exporting database structure..."

if pg_dump \
    --schema-only \
    --schema=public \
    --no-owner \
    --no-privileges \
    --no-password \
    --file="$OUTPUT"
then
    echo "Schema export successful."
else
    rm -f "$OUTPUT"
    echo "Schema export failed."
    exit 1
fi

chmod 600 "$OUTPUT"

echo
echo "Backup location: $OUTPUT"

echo
echo "===== FILE SIZE ====="
du -h "$OUTPUT"

echo
echo "===== TABLE DEFINITIONS ====="
grep -c '^CREATE TABLE ' "$OUTPUT" || true

echo
echo "===== FUNCTIONS ====="
grep -c '^CREATE FUNCTION ' "$OUTPUT" || true

echo
echo "===== INDEXES ====="
grep -c '^CREATE INDEX ' "$OUTPUT" || true

echo
echo "===== SECURITY POLICIES ====="
grep -c '^CREATE POLICY ' "$OUTPUT" || true

echo
echo "===== CHECKSUM ====="
sha256sum "$OUTPUT"

echo
echo "SUCCESS: Schema backup completed."
