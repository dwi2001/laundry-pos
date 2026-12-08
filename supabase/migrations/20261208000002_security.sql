-- =============================================================================
-- Keamanan: helper auth + Row Level Security per role
--   owner      : semua akses di tokonya
--   cashier    : order, pelanggan, pembayaran; tidak bisa ubah layanan/harga
--   technician : lihat antrean, ubah status lewat RPC set_item_status, upload foto
-- Semua data dibatasi store_id milik user yang login.
-- =============================================================================

create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------- Helper (security definer agar bisa baca profiles tanpa kena RLS) ----------
create function private.current_store_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.store_id
  from public.profiles p
  where p.id = (select auth.uid()) and p.is_active
$$;

create function private.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = (select auth.uid()) and p.is_active
$$;

create function private.has_role(variadic roles public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.current_user_role() = any (roles), false)
$$;

revoke all on all functions in schema private from public;
grant execute on function private.current_store_id() to authenticated;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.has_role(public.user_role[]) to authenticated;

-- ---------- Default kolom: frontend tidak perlu kirim store_id / created_by ----------
alter table public.customers           alter column store_id set default private.current_store_id();
alter table public.services            alter column store_id set default private.current_store_id();
alter table public.orders              alter column store_id set default private.current_store_id();
alter table public.order_items         alter column store_id set default private.current_store_id();
alter table public.order_item_services alter column store_id set default private.current_store_id();
alter table public.item_photos         alter column store_id set default private.current_store_id();
alter table public.payments            alter column store_id set default private.current_store_id();
alter table public.expenses            alter column store_id set default private.current_store_id();

alter table public.orders      alter column created_by  set default auth.uid();
alter table public.item_photos alter column created_by  set default auth.uid();
alter table public.payments    alter column received_by set default auth.uid();
alter table public.expenses    alter column created_by  set default auth.uid();

-- ---------- Aktifkan RLS di semua tabel ----------
alter table public.stores              enable row level security;
alter table public.profiles            enable row level security;
alter table public.customers           enable row level security;
alter table public.services            enable row level security;
alter table public.orders              enable row level security;
alter table public.order_counters      enable row level security;  -- tanpa policy: hanya via function
alter table public.order_items         enable row level security;
alter table public.order_item_services enable row level security;
alter table public.item_photos         enable row level security;
alter table public.payments            enable row level security;
alter table public.status_logs         enable row level security;  -- tanpa policy tulis: hanya via trigger
alter table public.expenses            enable row level security;

-- anon (belum login) tidak punya akses tabel sama sekali; halaman publik lewat RPC.
revoke all on all tables in schema public from anon;

-- ---------- stores ----------
create policy stores_select on public.stores for select to authenticated
  using (id = (select private.current_store_id()));
create policy stores_update on public.stores for update to authenticated
  using (id = (select private.current_store_id()) and (select private.has_role('owner')))
  with check (id = (select private.current_store_id()));

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy profiles_update on public.profiles for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')))
  with check (store_id = (select private.current_store_id()));
-- insert profil: otomatis dari trigger auth.users (lihat migration functions)

-- ---------- customers ----------
create policy customers_select on public.customers for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy customers_insert on public.customers for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy customers_update on public.customers for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')))
  with check (store_id = (select private.current_store_id()));
create policy customers_delete on public.customers for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')));

-- ---------- services (harga hanya owner) ----------
create policy services_select on public.services for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy services_insert on public.services for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner')));
create policy services_update on public.services for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')))
  with check (store_id = (select private.current_store_id()));
create policy services_delete on public.services for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')));

-- ---------- orders ----------
create policy orders_select on public.orders for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy orders_insert on public.orders for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy orders_update on public.orders for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')))
  with check (store_id = (select private.current_store_id()));
create policy orders_delete on public.orders for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')));

-- ---------- order_items (teknisi ubah status lewat RPC set_item_status) ----------
create policy order_items_select on public.order_items for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy order_items_insert on public.order_items for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy order_items_update on public.order_items for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')))
  with check (store_id = (select private.current_store_id()));
create policy order_items_delete on public.order_items for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')));

-- ---------- order_item_services ----------
create policy ois_select on public.order_item_services for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy ois_insert on public.order_item_services for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy ois_update on public.order_item_services for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')))
  with check (store_id = (select private.current_store_id()));
create policy ois_delete on public.order_item_services for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));

-- ---------- item_photos (semua role boleh upload) ----------
create policy item_photos_select on public.item_photos for select to authenticated
  using (store_id = (select private.current_store_id()));
create policy item_photos_insert on public.item_photos for insert to authenticated
  with check (store_id = (select private.current_store_id()));
create policy item_photos_delete on public.item_photos for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));

-- ---------- payments (teknisi tidak bisa lihat uang) ----------
create policy payments_select on public.payments for select to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy payments_insert on public.payments for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy payments_update on public.payments for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')))
  with check (store_id = (select private.current_store_id()));
create policy payments_delete on public.payments for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')));

-- ---------- status_logs (read-only) ----------
create policy status_logs_select on public.status_logs for select to authenticated
  using (store_id = (select private.current_store_id()));

-- ---------- expenses (owner; kasir boleh mencatat & melihat catatannya sendiri) ----------
create policy expenses_select on public.expenses for select to authenticated
  using (
    store_id = (select private.current_store_id())
    and ((select private.has_role('owner')) or created_by = (select auth.uid()))
  );
create policy expenses_insert on public.expenses for insert to authenticated
  with check (store_id = (select private.current_store_id()) and (select private.has_role('owner', 'cashier')));
create policy expenses_update on public.expenses for update to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')))
  with check (store_id = (select private.current_store_id()));
create policy expenses_delete on public.expenses for delete to authenticated
  using (store_id = (select private.current_store_id()) and (select private.has_role('owner')));
