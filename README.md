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

View `order_summaries`: subtotal, total, dibayar, sisa, `order_status`, `payment_status` per nota.

**User production** dibuat lewat Supabase Admin API / dashboard dengan
`app_metadata = {"store_id": "<uuid toko>", "role": "owner|cashier|technician"}` → profil terbuat otomatis.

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
  app/          router & providers
  api/          SEMUA akses data (Supabase/R2) — komponen tidak memanggil supabase langsung
  components/   komponen bersama (layout, UI)
  features/     per fitur: auth, kasir, antrean, dashboard, master, status (publik)
  lib/          util (supabase client, phone, dll.)
supabase/       config + migrations + seed
wrangler.jsonc      konfigurasi deploy Cloudflare (SPA fallback)
```

## Deploy (Cloudflare Workers — static assets)

Terhubung lewat Git (Workers & Pages → Workers Builds). Push ke `main` = deploy otomatis.

- Build command: `pnpm build` · Deploy command: `npx wrangler deploy` (membaca `wrangler.jsonc`)
- SPA fallback diatur di `wrangler.jsonc` (`not_found_handling: single-page-application`), **bukan** `_redirects`.
- Env `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` diisi sebagai **Build variables** (Settings → Build), karena di-embed saat build.
- ⚠️ Jangan pernah menaruh **service_role key** di env frontend.
