-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(31);

-- Helper: login sebagai user tertentu (atau anon jika null)
create schema tests;
grant usage, create on schema tests to anon, authenticated;

create or replace function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  if p_user is null then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    execute 'set local role anon';
  else
    perform set_config('request.jwt.claims',
      json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
  end if;
end $$;

create or replace function tests.items_basic() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true, 'services', jsonb_build_array(
      jsonb_build_object('service_id', (select id from public.services where code = 'S02')),
      jsonb_build_object('service_id', (select id from public.services where code = 'S04')))),
    jsonb_build_object('item_type', 'Tas', 'condition_agreed', true, 'services', jsonb_build_array(
      jsonb_build_object('service_id', (select id from public.services where code = 'T03')))))
$$;

grant execute on all functions in schema tests to anon, authenticated;

-- ========== GRANT (harus sama dengan production) ==========
select table_privs_are('public', 'profiles', 'authenticated', array['SELECT'],
  'authenticated: profiles hanya SELECT (ubah lewat RPC update_staff)');
select table_privs_are('public', 'order_counters', 'authenticated', array[]::text[],
  'authenticated: order_counters tanpa akses langsung');
select table_privs_are('public', 'customers', 'anon', array[]::text[],
  'anon: tanpa akses tabel');

-- ========== Trigger profil ==========
select is((select count(*)::int from public.profiles where id::text like 'aaaaaaaa-%'), 3, 'seed: trigger auth.users membuat 3 profil');

-- ========== OWNER ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.services where code ~ '^[SLT][0-9]{2}$'), 12, 'owner melihat 12 layanan seed');
select lives_ok($$ update public.services set price = 56000 where code = 'S02' $$, 'owner boleh ubah harga');
select is((select price from public.services where code = 'S02'), 56000::numeric, 'harga berubah');
select lives_ok($$ update public.services set price = 55000 where code = 'S02' $$, 'kembalikan harga');

-- ========== KASIR ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');

-- create_order mengembalikan { message, data: order_summaries }
create table tests.t_order as
  select * from jsonb_populate_record(null::public.order_summaries, public.create_order(
    'cccccccc-0000-0000-0000-000000000002', tests.items_basic(),
    p_payment => '{"method":"cash","amount":50000}') -> 'data');
grant select on tests.t_order to anon, authenticated;

select matches((select order_number from tests.t_order), '^LS-[0-9]{6}-[0-9]{3}$', 'format nomor nota LS-YYMMDD-NNN');
select results_eq(
  $$ select tag_code from public.order_items where order_id = (select id from tests.t_order) order by tag_code $$,
  $$ select (select order_number from tests.t_order) || x from unnest(array['-A','-B']) x $$,
  'tag item A, B');
select is((select subtotal from public.order_summaries where id = (select id from tests.t_order)), 190000::numeric,
  'subtotal 55k + 75k + 60k');
select is((select balance from public.order_summaries where id = (select id from tests.t_order)), 140000::numeric,
  'sisa tagihan setelah DP 50k');
select is((select payment_status from public.order_summaries where id = (select id from tests.t_order)), 'partial',
  'status bayar DP');
select is((select estimated_done_on - (received_at at time zone 'Asia/Jakarta')::date from tests.t_order), 4,
  'estimasi = durasi layanan terlama (4 hari)');
select is((select count(*)::int from public.status_logs sl join public.order_items oi on oi.id = sl.order_item_id
           where oi.order_id = (select id from tests.t_order)), 2, 'status_logs awal tercatat per item');

create table tests.t_express as
  select * from jsonb_populate_record(null::public.order_summaries, public.create_order(
    'cccccccc-0000-0000-0000-000000000002',
    jsonb_build_array(jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true, 'services', jsonb_build_array(
      jsonb_build_object('service_id', (select id from public.services where code = 'S02'))))),
    p_is_express => true) -> 'data');
select is(
  (select line_total from public.order_item_services ois
     join public.order_items oi on oi.id = ois.order_item_id
     where oi.order_id = (select id from tests.t_express)),
  82500::numeric, 'express +50%: 55k → 82.5k');

select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000002', tests.items_basic(), p_discount => 999999) $$,
  '22023', null, 'diskon melebihi subtotal ditolak');
select throws_ok(
  $$ insert into public.services (code, name, category, price) values ('X01', 'Ilegal', 'shoe', 1) $$,
  '42501', null, 'kasir tidak boleh menambah layanan');

insert into public.customers (name, phone) values ('Tes Normalisasi', '0812-9999-8888');
select is((select phone from public.customers where name = 'Tes Normalisasi'), '6281299998888',
  'no. HP dinormalisasi ke 62…');

-- ========== TEKNISI ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select is((select count(*)::int from public.payments), 0, 'teknisi tidak bisa melihat pembayaran');
select ok((select count(*) from public.order_items) > 0, 'teknisi bisa melihat antrean');
select ok((select bool_and(balance is null and payment_status is null) from public.order_summaries),
  'teknisi tidak melihat sisa tagihan / status bayar');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000002', tests.items_basic()) $$,
  '42501', null, 'teknisi tidak bisa membuat order');

select lives_ok(
  $$ select public.set_item_status((select id from public.order_items where tag_code = (select order_number from tests.t_order) || '-A'),
                                   'in_progress', 'mulai dicuci') $$,
  'teknisi ubah status lewat RPC');
select is(
  (select note from public.status_logs where to_status = 'in_progress' order by changed_at desc limit 1),
  'mulai dicuci', 'catatan status tersimpan di status_logs');
select throws_ok(
  $$ select public.set_item_status((select id from public.order_items where tag_code = (select order_number from tests.t_order) || '-A'), 'picked_up') $$,
  '42501', null, 'teknisi tidak bisa set Diambil');

-- ========== ANON (pelanggan) ==========
select tests.login(null);
select is(
  (public.get_public_status((select public_token from tests.t_order)) ->> 'order_number'),
  (select order_number from tests.t_order), 'status publik bisa dibuka dengan token');
select ok(
  position('6285711112222' in public.get_public_status((select public_token from tests.t_order))::text) = 0
  and position('Sinta' in public.get_public_status((select public_token from tests.t_order))::text) = 0,
  'status publik tidak membocorkan no. HP / nama pelanggan');
select throws_ok($$ select * from public.orders $$, '42501', null, 'anon tidak bisa baca tabel orders');

-- ========== ISOLASI TOKO ==========
reset role;
insert into public.stores (id, name) values ('22222222-2222-2222-2222-222222222222', 'Toko Lain');
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-0000-0000-000000000001', 'authenticated',
        'authenticated', 'owner@toko-lain.local',
        '{"store_id":"22222222-2222-2222-2222-222222222222","role":"owner"}', now(), now());
select tests.login('bbbbbbbb-0000-0000-0000-000000000001');
select is((select count(*)::int from public.orders) + (select count(*)::int from public.customers), 0,
  'owner toko lain tidak melihat data toko ini');

-- service_role (Edge Function) sama seperti production: hanya SELECT profiles.
select is(
  (select string_agg(c.relname || ':' || p.priv, ',' order by c.relname, p.priv)
     from pg_class c
     join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
     cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as p(priv)
    where c.relkind in ('r', 'v') and has_table_privilege('service_role', c.oid, p.priv)),
  'profiles:SELECT', 'service_role hanya boleh membaca profiles');

select * from finish();
rollback;
