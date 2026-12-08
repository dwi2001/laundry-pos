-- =============================================================================
-- Skema inti POS laundry sepatu & tas
-- Semua tabel bisnis punya store_id (siap multi-cabang/SaaS).
-- Tabel anak memakai composite FK (parent_id, store_id) agar store_id tidak
-- mungkin berbeda dengan parent-nya.
-- =============================================================================

-- ---------- Enum ----------
create type public.user_role as enum ('owner', 'cashier', 'technician');
create type public.service_category as enum ('shoe', 'bag', 'other');
create type public.item_status as enum (
  'queued',       -- Antre
  'in_progress',  -- Dikerjakan
  'qc',           -- QC
  'done',         -- Selesai (siap diambil)
  'picked_up',    -- Diambil
  'complaint',    -- Komplain / dikerjakan ulang
  'cancelled'     -- Batal
);
create type public.payment_method as enum ('cash', 'transfer', 'qris');
create type public.payment_type as enum ('dp', 'settlement', 'refund');
create type public.photo_kind as enum ('before', 'after', 'damage');
create type public.expense_category as enum (
  'material', 'equipment', 'rent', 'salary', 'utility', 'marketing', 'other'
);

-- ---------- Toko ----------
create table public.stores (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null check (length(trim(name)) > 0),
  phone                text,
  address              text,
  order_prefix         text not null default 'LS' check (order_prefix ~ '^[A-Z0-9]{1,6}$'),
  express_surcharge    numeric(5,4) not null default 0.5 check (express_surcharge >= 0),
  pickup_reminder_days int not null default 14 check (pickup_reminder_days > 0),
  timezone             text not null default 'Asia/Jakarta',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
comment on column public.stores.express_surcharge is 'Tambahan harga express, 0.5 = +50%';

-- ---------- Profil user (1:1 dengan auth.users) ----------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  store_id   uuid not null references public.stores (id) on delete restrict,
  full_name  text not null,
  role       public.user_role not null,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, store_id)
);
create index profiles_store_idx on public.profiles (store_id);

-- ---------- Pelanggan ----------
create table public.customers (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references public.stores (id) on delete restrict,
  name       text not null check (length(trim(name)) > 0),
  phone      text not null check (phone ~ '^62[0-9]{7,13}$'),  -- dinormalisasi: 62xxxxxxxxx
  address    text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, phone),
  unique (id, store_id)
);
create index customers_store_name_idx on public.customers (store_id, lower(name));

-- ---------- Layanan ----------
create table public.services (
  id             uuid primary key default gen_random_uuid(),
  store_id       uuid not null references public.stores (id) on delete restrict,
  code           text not null check (code ~ '^[A-Z0-9-]{1,10}$'),
  name           text not null check (length(trim(name)) > 0),
  category       public.service_category not null,
  price          numeric(12,0) not null check (price >= 0),
  estimated_days int not null default 1 check (estimated_days >= 0),
  description    text,
  is_active      boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (store_id, code),
  unique (id, store_id)
);

-- ---------- Order / Nota ----------
create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null references public.stores (id) on delete restrict,
  order_number      text not null,                          -- LS-261208-001
  customer_id       uuid not null,
  received_at       timestamptz not null default now(),
  estimated_done_on date,
  is_express        boolean not null default false,
  discount          numeric(12,0) not null default 0 check (discount >= 0),
  notes             text,
  public_token      text not null default replace(gen_random_uuid()::text, '-', ''),
  cancelled_at      timestamptz,
  created_by        uuid references public.profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (store_id, order_number),
  unique (public_token),
  unique (id, store_id),
  foreign key (customer_id, store_id) references public.customers (id, store_id) on delete restrict
);
create index orders_store_received_idx on public.orders (store_id, received_at desc);
create index orders_customer_idx on public.orders (customer_id);

-- Counter nomor nota per toko per hari (diakses hanya lewat function)
create table public.order_counters (
  store_id uuid not null references public.stores (id) on delete cascade,
  day      date not null,
  last_seq int not null default 0,
  primary key (store_id, day)
);

-- ---------- Item (1 barang) ----------
create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null,
  order_id          uuid not null,
  tag_code          text not null,                          -- LS-261208-001-A
  item_type         text not null check (length(trim(item_type)) > 0),  -- Sneakers, Tas kulit, ...
  brand             text,
  color             text,
  size              text,
  initial_condition text,
  condition_agreed  boolean not null default false,
  status            public.item_status not null default 'queued',
  assigned_to       uuid references public.profiles (id) on delete set null,
  done_at           timestamptz,
  picked_up_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (store_id, tag_code),
  unique (id, store_id),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete cascade
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_store_status_idx on public.order_items (store_id, status);

-- ---------- Layanan per item (harga di-snapshot) ----------
create table public.order_item_services (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null,
  order_item_id   uuid not null,
  service_id      uuid not null,
  service_name    text not null,                            -- snapshot
  unit_price      numeric(12,0) not null check (unit_price >= 0),  -- snapshot
  qty             int not null default 1 check (qty > 0),
  surcharge_rate  numeric(5,4) not null default 0 check (surcharge_rate >= 0),
  estimated_days  int not null default 0 check (estimated_days >= 0),  -- snapshot (setelah express)
  line_total      numeric(12,0) generated always as (round(unit_price * qty * (1 + surcharge_rate))) stored,
  created_at      timestamptz not null default now(),
  foreign key (order_item_id, store_id) references public.order_items (id, store_id) on delete cascade,
  foreign key (service_id, store_id) references public.services (id, store_id) on delete restrict
);
create index order_item_services_item_idx on public.order_item_services (order_item_id);
create index order_item_services_service_idx on public.order_item_services (service_id);

-- ---------- Foto ----------
create table public.item_photos (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null,
  order_item_id uuid not null,
  kind          public.photo_kind not null,
  storage_key   text not null,                              -- key di R2 / storage
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  foreign key (order_item_id, store_id) references public.order_items (id, store_id) on delete cascade
);
create index item_photos_item_idx on public.item_photos (order_item_id);

-- ---------- Pembayaran ----------
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null,
  order_id    uuid not null,
  type        public.payment_type not null,
  method      public.payment_method not null,
  amount      numeric(12,0) not null check (amount > 0),    -- selalu positif; refund dikurangkan di view
  paid_at     timestamptz not null default now(),
  received_by uuid references public.profiles (id) on delete set null,
  notes       text,
  created_at  timestamptz not null default now(),
  foreign key (order_id, store_id) references public.orders (id, store_id) on delete restrict
);
create index payments_order_idx on public.payments (order_id);
create index payments_store_paid_idx on public.payments (store_id, paid_at desc);

-- ---------- Riwayat status (audit trail, diisi trigger) ----------
create table public.status_logs (
  id            bigint generated always as identity primary key,
  store_id      uuid not null,
  order_item_id uuid not null,
  from_status   public.item_status,
  to_status     public.item_status not null,
  changed_by    uuid references public.profiles (id) on delete set null,
  note          text,
  changed_at    timestamptz not null default now(),
  foreign key (order_item_id, store_id) references public.order_items (id, store_id) on delete cascade
);
create index status_logs_item_idx on public.status_logs (order_item_id, changed_at);

-- ---------- Pengeluaran ----------
create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores (id) on delete restrict,
  category    public.expense_category not null,
  amount      numeric(12,0) not null check (amount > 0),
  description text,
  spent_on    date not null default current_date,
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index expenses_store_spent_idx on public.expenses (store_id, spent_on desc);

-- ---------- updated_at otomatis ----------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['stores','profiles','customers','services','orders','order_items'] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t);
  end loop;
end;
$$;
