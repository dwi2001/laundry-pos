# Laundry POS — Sepatu & Tas

PWA kasir & pencatatan laundry sepatu/tas.
Stack: **Vite + React + TypeScript · Tailwind v4 · React Router · TanStack Query · Supabase · Cloudflare Pages (+ R2)**.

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

## Script

| Script | Fungsi |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm build` | Typecheck + build produksi (`dist/`) |
| `pnpm preview` | Preview hasil build (tes PWA) |
| `pnpm lint` | oxlint |
| `pnpm test` | Vitest |

## Struktur

```
src/
  app/          router & providers
  api/          SEMUA akses data (Supabase/R2) — komponen tidak memanggil supabase langsung
  components/   komponen bersama (layout, UI)
  features/     per fitur: auth, kasir, antrean, dashboard, master, status (publik)
  lib/          util (supabase client, phone, dll.)
supabase/       config + migrations + seed
public/_redirects   SPA fallback untuk Cloudflare Pages
```

## Deploy (Cloudflare Pages)

Build command `pnpm build`, output `dist`, env `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY`.
⚠️ Jangan pernah menaruh **service_role key** di env frontend.
