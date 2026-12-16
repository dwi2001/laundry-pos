# Laundry POS — Sepatu & Tas

PWA kasir & pencatatan laundry sepatu/tas.
Stack: **Vite + React + TypeScript · Tailwind v4 · React Router · TanStack Query · Supabase · Cloudflare Workers static assets (+ R2)**.

Rancangan, arsitektur & checklist: `~/Documents/MD/aplikasi-pos-laundry-shoes-and-bag/`.

## Setup lokal

```bash
nvm use            # Node 22 (.nvmrc)
pnpm install
cp .env.example .env.local   # isi URL & anon key Supabase
pnpm dev                     # http://localhost:5173
```

Database lokal (butuh Docker):

```bash
pnpm db:start      # Supabase lokal (Studio di http://127.0.0.1:54323)
pnpm db:reset      # jalankan ulang semua migration + seed
pnpm db:types      # generate src/lib/database.types.ts
pnpm db:stop
```

## Database

Migration di `supabase/migrations/`, seed lokal di `supabase/seed.sql`, test pgTAP di `supabase/tests/`.

**Login lokal** (setelah `pnpm db:reset`, password `password123`):
`owner@laundry.local` · `kasir@laundry.local` · `teknisi@laundry.local`

| Role | Akses |
|---|---|
| owner | Semua data tokonya, ubah harga layanan, kelola user, pengeluaran |
| cashier | Pelanggan, order, pembayaran; **tidak** bisa ubah layanan/harga |
| technician | Lihat antrean, ubah status via `set_item_status`, upload foto; **tidak** bisa lihat pembayaran |

Semua tabel punya `store_id` (otomatis terisi dari user login) dan dibatasi RLS per toko.

**RPC utama**

| Function | Fungsi |
|---|---|
| `create_order(customer_id, items, is_express, discount, notes, payment)` | Buat nota + item + layanan + DP dalam 1 transaksi; nomor nota `LS-YYMMDD-NNN`, tag `…-A` |
| `set_item_status(item_id, status, note)` | Ubah status item (tercatat di `status_logs`) |
| `get_public_status(token)` | Status pesanan untuk pelanggan (tanpa login, tanpa data pribadi) |
| `get_dashboard(from, to)` | Angka dashboard owner: antrean, terlambat, belum diambil, piutang, keuangan & pendapatan per layanan di periode (definisi sama dengan sheet Dashboard spreadsheet) |
| `save_expense(category, amount, spent_on, description, id)` | Catat pengeluaran (kasir & owner) / ubah (owner). Tanggal tidak boleh di masa depan |
| `delete_expense(id)` | Hapus pengeluaran (owner) |
| `list_staff()` · `update_staff(id, full_name, role, is_active)` | Daftar akun toko (+ email) & ubah nama/role/status (owner; tidak bisa untuk akun sendiri) |
| `import_customers(rows)` · `import_services(rows)` · `import_orders(orders)` | Import CSV dari spreadsheet lama (owner); atomik, nota yang sudah ada dilewati |
| `add_item_photo(item_id, kind, storage_key)` · `delete_item_photo(id)` | Catat foto barang setelah upload (semua role) / batalkan foto sendiri ≤ 10 menit (foto lain terkunci sebagai bukti) |
| `update_store_settings(p)` | Pengaturan toko (owner): identitas, info bayar, catatan kaki, prefix nota, express, batas hari, template WA |

View `order_summaries`: subtotal, total, dibayar, sisa, `order_status`, `payment_status` per nota.

**User / karyawan** dibuat owner di aplikasi: **Master → Pengguna** (tambah akun, ubah role, nonaktifkan, reset password).
Owner pertama sebuah toko dibuat lewat dashboard Supabase / Admin API dengan
`app_metadata = {"store_id": "<uuid toko>", "role": "owner"}` → profil terbuat otomatis (trigger saat INSERT atau saat `app_metadata` diisi).

## Edge Function

`supabase/functions/admin-users`: aksi yang butuh Admin API (service role), khusus owner: **buat akun** dan **reset password** staf.
Service role key disediakan otomatis oleh Supabase di function, dan tidak pernah ada di frontend.

`supabase/functions/cleanup-photos`: hapus otomatis foto barang **14 hari setelah Diambil / Batal**, plus file yatim di bucket.
Tanpa login (`verify_jwt: false`); aman karena hanya menghapus yang sudah lewat aturan. Dipanggil aplikasi (maks. 1x sehari per
perangkat) dan workflow keep-alive harian. Foto tidak pernah dihapus selama barang masih aktif, belum diambil, atau Komplain.

```bash
pnpm exec supabase functions serve                                      # lokal (perlu untuk pnpm test:integration)
pnpm exec supabase functions deploy admin-users                         # production
pnpm exec supabase functions deploy cleanup-photos --no-verify-jwt      # production
```

## Import dari spreadsheet

Master → **Import** (owner). Export tiap sheet template ke CSV (Excel: Save As → CSV; pemisah `,` atau `;` dikenali), urutan:
**Layanan** (kode lama diperbarui) → **Pelanggan** (no. WA terdaftar dilewati) → **Order aktif** (CSV sheet Nota + Item).
Order: hanya nota dengan barang belum Diambil/Batal; no. nota & tag lama dipakai, counter nota digeser agar tidak bentrok;
harga diambil dari kolom Harga spreadsheet; "Dibayar" dicatat sebagai 1 pembayaran Tunai di Tgl Masuk. Impor ulang aman.

## Foto barang

Bucket privat Supabase Storage `item-photos` (gratis 1 GB), path `{store_id}/{order_item_id}/{uuid}.webp`.
Foto dikompres di browser (WebP, sisi terpanjang 1600 px, ±150–300 KB) lalu ditampilkan lewat URL sementara (1 jam).
Dengan aturan hapus 14 hari, pemakaian diperkirakan stabil ±200–300 MB.
Foto adalah **bukti kondisi barang**: setelah tersimpan tidak bisa dihapus siapa pun (termasuk owner), kecuali
pengunggahnya membatalkan dalam 10 menit (salah foto). Hapus langsung lewat Storage API ditutup.

## Template pesan WA

Pengaturan (owner) → Template pesan WhatsApp: **Nota order**, **Siap diambil**, **Pengingat belum diambil**.
Placeholder `{pelanggan}`, `{no_nota}`, `{toko}`, `{total}`, `{sisa}`, `{link_status}`, dll. (daftar di `features/orders/messages.ts`);
baris yang placeholder-nya kosong disembunyikan. Template kosong / sama dengan default = pakai default aplikasi.

## Script

| Script | Fungsi |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm build` | Typecheck + build produksi (`dist/`) |
| `pnpm preview` | Preview hasil build (tes PWA) |
| `pnpm lint` | oxlint |
| `pnpm test` | Vitest |
| `pnpm db:test` | Test database (pgTAP: RLS & RPC) |

## Struktur

```
src/
  main.tsx · index.css · env.d.ts
  app/                App.tsx · providers.tsx · router.tsx
  api/                SEMUA akses data (Supabase) + unit test-nya — komponen tidak memanggil supabase langsung
  components/
    layout/           AppLayout · FullScreenMessage · Placeholder
    ui/               komponen dasar tanpa logika bisnis (Button, Card, Field, Modal, InfoList, SegmentedTabs…)
                      + styles.ts (buttonClass, cardClass, inputClass)
    customer/         komponen domain pelanggan dipakai ≥2 fitur (CustomerForm, customerResult)
    payment/          komponen domain pembayaran dipakai ≥2 fitur (MethodPicker)
  features/<fitur>/   halaman + komponen khusus fitur: auth, kasir, order, antrean, dashboard, master, status
  lib/                fungsi & konstanta murni: format, labels, pricing, search, phone, supabase client, database.types
  tests/integration/  test ke Supabase lokal (pnpm test:integration)
supabase/             config + migrations + seed + tests (pgTAP)
wrangler.jsonc        konfigurasi deploy Cloudflare (SPA fallback)
```

Aturan:
- **Struktur per fitur, bukan atomic design.** Komponen lahir di folder fiturnya; dipindah ke
  `components/<domain>/` (atau `components/ui/` jika tanpa logika bisnis) baru saat **fitur kedua** membutuhkannya.
- **Label tampilan enum** (status, metode bayar, kategori) hanya di `lib/labels.ts`.
- Unit test di samping file yang dites (`*.test.ts`); test ke database di `tests/integration/` dan `supabase/tests/`.
- **Penulisan data lewat RPC** yang mengembalikan `{ message, data }`; pesan berhasil/gagal ditulis di
  backend dan frontend menampilkannya apa adanya (`callRpc`, `ResultModal`). Baca data boleh langsung ke tabel/view.
- Pesan di frontend hanya untuk kasus tanpa respons backend (koneksi putus, sesi habis) dan validasi form ringan.

## Deploy (Cloudflare Workers — static assets)

Terhubung lewat Git (Workers & Pages → Workers Builds). Push ke `main` = deploy otomatis.

- Build command: `pnpm build` · Deploy command: `npx wrangler deploy` (membaca `wrangler.jsonc`)
- SPA fallback diatur di `wrangler.jsonc` (`not_found_handling: single-page-application`), **bukan** `_redirects`.
- Env `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` diisi sebagai **Build variables** (Settings → Build), karena di-embed saat build.
- ⚠️ Jangan pernah menaruh **service_role key** di env frontend.

## Backup & keep-alive (GitHub Actions)

Supabase Free **tidak punya backup otomatis** dan mem-**pause** project setelah 7 hari tanpa aktivitas.

| Workflow | Jadwal | Fungsi |
|---|---|---|
| `backup.yml` | 02:00 WIB tiap hari (+ manual) | `scripts/db-backup.sh`: dump roles, schema, data (termasuk `auth.users`) dan riwayat migration → `.tar.gz.gpg` terenkripsi → artifact GitHub (30 hari) + R2 `db/` (opsional) |
| `keep-alive.yml` | 08:00 WIB tiap hari (+ manual) | Ping RPC `get_public_status` supaya project tidak di-pause |

**Secrets** (GitHub → Settings → Secrets and variables → Actions):

| Secret | Isi |
|---|---|
| `SUPABASE_DB_URL` | Supabase → Connect → **Session pooler** (port 5432), password DB sudah diisi. Jangan pakai *Direct connection*, karena hanya IPv6 dan runner GitHub tidak punya IPv6. |
| `BACKUP_PASSPHRASE` | Passphrase enkripsi yang panjang dan acak. **Simpan juga di password manager**, karena tanpa passphrase ini backup tidak bisa dibuka. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Sama dengan `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` |
| `R2_BUCKET`, `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | *Opsional*. Kalau `R2_BUCKET` kosong, langkah R2 dilewati. Atur lifecycle rule di bucket (mis. hapus setelah 90 hari). |

Kalau workflow terjadwal gagal, GitHub mengirim email ke pemilik repo. Cek tab **Actions** sesekali.

**Restore** ke project Supabase **baru/kosong**. Tujuan yang sudah berisi skema akan bentrok, dan karena restore berjalan dalam satu transaksi, seluruhnya dibatalkan:

```bash
# unduh arsip dari Actions → run "Backup DB" → Artifacts (atau dari R2)
BACKUP_PASSPHRASE='…' scripts/db-restore.sh laundry-pos-YYYYMMDD-HHMMSS.tar.gz.gpg 'postgresql://postgres.<ref>:<pw>@<pooler-host>:5432/postgres'
```

Tanpa argumen ke-2, tujuan restore adalah Supabase lokal. Tujuan non-lokal harus dikonfirmasi dengan mengetik `restore`. Kalau `psql` tidak terpasang, script memakai Docker `postgres:17`.
Backup manual ke folder `backups/` (di-ignore Git): `SUPABASE_DB_URL='…' BACKUP_PASSPHRASE='…' scripts/db-backup.sh`.
Dari laptop yang sudah `supabase link`, tidak perlu password DB: `SUPABASE_DB_URL=linked BACKUP_PASSPHRASE="$(cat ~/.config/laundry-pos/backup-passphrase)" scripts/db-backup.sh`.
Foto di Storage tidak ikut di-backup (sengaja: foto hanya disimpan sementara, lihat *Foto bukti*).
