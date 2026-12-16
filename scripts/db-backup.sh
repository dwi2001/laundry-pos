#!/usr/bin/env bash
# Backup database Supabase → satu file .tar.gz (atau .tar.gz.gpg kalau BACKUP_PASSPHRASE diisi).
#
# Pakai:
#   scripts/db-backup.sh [folder-output]            # default folder: backups/
# Env:
#   SUPABASE_DB_URL     connection string DB (kosong = Supabase lokal; "linked" = project yang
#                       di-link lewat `supabase link`, tanpa password DB — praktis untuk backup manual)
#                       Untuk prod pakai *Session pooler* (port 5432), bukan direct connection:
#                       runner GitHub tidak punya IPv6, sedangkan direct connection hanya IPv6.
#   BACKUP_PASSPHRASE   kalau diisi, arsip dienkripsi (gpg AES256). WAJIB di CI karena
#                       dump berisi data pelanggan & hash password.
#   SUPABASE_BIN        perintah CLI supabase (default: "pnpm exec supabase")
#
# Isi arsip (format restore resmi Supabase):
#   roles.sql, schema.sql, data.sql (termasuk auth.users), history_schema.sql + history_data.sql
#   (riwayat migration, supaya `supabase db push` tetap tahu migration mana yang sudah jalan).
set -euo pipefail

out_dir=${1:-backups}
sb=${SUPABASE_BIN:-pnpm exec supabase}
stamp=$(date -u +%Y%m%d-%H%M%S)
name="laundry-pos-$stamp"

if [[ "${SUPABASE_DB_URL:-}" == "linked" ]]; then
  target=(--remote)
elif [[ -n "${SUPABASE_DB_URL:-}" ]]; then
  target=("--remote=$SUPABASE_DB_URL")
else
  target=(--local)
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
dir="$work/$name"
mkdir -p "$dir" "$out_dir"

dump() { $sb db dump "${target[@]}" "$@"; }

echo "→ roles";   dump -f "$dir/roles.sql" --role-only
echo "→ schema";  dump -f "$dir/schema.sql"
echo "→ data";    dump -f "$dir/data.sql" --data-only --use-copy
echo "→ history"; dump -f "$dir/history_schema.sql" -s supabase_migrations
                  dump -f "$dir/history_data.sql" --data-only -s supabase_migrations

# Cek kewajaran: dump yang kosong/terpotong jangan sampai dianggap backup sukses.
for t in stores profiles orders order_items payments; do
  grep -q "^COPY \"public\".\"$t\"" "$dir/data.sql" || { echo "✗ data.sql tidak berisi public.$t" >&2; exit 1; }
done
grep -q '^COPY "auth"."users"' "$dir/data.sql" || { echo "✗ data.sql tidak berisi auth.users" >&2; exit 1; }
grep -q 'CREATE TABLE IF NOT EXISTS "public"."orders"' "$dir/schema.sql" || { echo "✗ schema.sql tidak lengkap" >&2; exit 1; }

archive="$out_dir/$name.tar.gz"
tar -czf "$archive" -C "$work" "$name"

if [[ -n "${BACKUP_PASSPHRASE:-}" ]]; then
  gpg --batch --yes --quiet --pinentry-mode loopback --symmetric --cipher-algo AES256 \
      --passphrase-fd 3 --output "$archive.gpg" "$archive" 3<<<"$BACKUP_PASSPHRASE"
  rm "$archive"
  archive="$archive.gpg"
fi

echo "✓ $archive ($(du -h "$archive" | cut -f1))"
