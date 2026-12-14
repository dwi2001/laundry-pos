#!/usr/bin/env bash
# Restore arsip dari scripts/db-backup.sh ke database Supabase yang MASIH KOSONG
# (project baru, atau lokal yang sudah dikosongkan). Jangan restore ke DB yang sudah berisi skema:
# CREATE TABLE akan bentrok dan seluruh restore dibatalkan (single transaction).
#
# Pakai:
#   scripts/db-restore.sh <arsip.tar.gz|arsip.tar.gz.gpg> [connection-string]
#   connection string kosong = Supabase lokal (postgresql://postgres:postgres@127.0.0.1:54322/postgres)
# Env:
#   BACKUP_PASSPHRASE   untuk arsip .gpg (kalau kosong, gpg akan menanyakan)
set -euo pipefail

archive=${1:?pakai: scripts/db-restore.sh <arsip> [connection-string]}
db_url=${2:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}

if [[ "$db_url" != *"127.0.0.1"* && "$db_url" != *"localhost"* ]]; then
  read -r -p "Restore ke database NON-lokal. Ketik 'restore' untuk lanjut: " ok
  [[ "$ok" == "restore" ]] || { echo "Dibatalkan."; exit 1; }
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

if [[ "$archive" == *.gpg ]]; then
  if [[ -n "${BACKUP_PASSPHRASE:-}" ]]; then
    gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$archive" 3<<<"$BACKUP_PASSPHRASE" \
      | tar -xz -C "$work"
  else
    gpg --quiet --decrypt "$archive" | tar -xz -C "$work"
  fi
else
  tar -xzf "$archive" -C "$work"
fi
dir=$(find "$work" -mindepth 1 -maxdepth 1 -type d | head -1)

# psql lokal kalau ada; kalau tidak, pakai image postgres:17 lewat Docker.
psql_run() {
  if command -v psql >/dev/null; then
    (cd "$dir" && psql "$@")
  else
    docker run --rm --network host -v "$dir":/b -w /b postgres:17 psql "$@"
  fi
}

echo "→ roles + schema + data"
psql_run --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql --dbname "$db_url"

echo "→ riwayat migration"
psql_run --single-transaction --variable ON_ERROR_STOP=1 \
  --file history_schema.sql --file history_data.sql --dbname "$db_url"

echo "✓ restore selesai"
