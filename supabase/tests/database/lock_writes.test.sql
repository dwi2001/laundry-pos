-- Penulisan data transaksi hanya lewat RPC; RPC definer tetap terisolasi per toko.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

create schema tests;
grant usage, create on schema tests to authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

-- Toko lain (dibuat sebagai superuser) untuk uji isolasi
insert into public.stores (id, name) values ('99999999-0000-0000-0000-000000000001', 'Toko Lain');
insert into public.customers (id, store_id, name, phone)
  values ('99999999-0000-0000-0000-000000000002', '99999999-0000-0000-0000-000000000001', 'Pelanggan Lain', '6289900000001');
insert into public.orders (id, store_id, order_number, customer_id)
  values ('99999999-0000-0000-0000-000000000003', '99999999-0000-0000-0000-000000000001', 'XX-1', '99999999-0000-0000-0000-000000000002');

-- ========== Kasir ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
create table tests.o as
  select (public.create_order('cccccccc-0000-0000-0000-000000000001',
    jsonb_build_array(jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true,
      'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = 'S01'))))),
    p_payment => '{"method":"cash","amount":10000}') -> 'data' ->> 'id')::uuid as id;
select ok((select id from tests.o) is not null, 'create_order (definer) tetap jalan');
select is((select count(*) from public.payments where order_id = (select id from tests.o))::int, 1, 'DP awal tercatat');
select is((select received_by::text from public.payments where order_id = (select id from tests.o)),
  'aaaaaaaa-0000-0000-0000-000000000002', 'pencatat pembayaran = kasir yang login');
select is((select created_by::text from public.orders where id = (select id from tests.o)),
  'aaaaaaaa-0000-0000-0000-000000000002', 'pembuat order = kasir yang login');
select lives_ok($$ select public.add_payment((select id from tests.o), 5000, 'qris') $$, 'add_payment (definer) tetap jalan');

select throws_ok(
  $$ insert into public.payments (order_id, type, method, amount) values ((select id from tests.o), 'refund', 'cash', 15000) $$,
  '42501', null, 'kasir tidak bisa insert refund langsung');
select throws_ok(
  $$ update public.order_items set status = 'picked_up' where order_id = (select id from tests.o) $$,
  '42501', null, 'kasir tidak bisa ubah status barang langsung');
select throws_ok(
  $$ update public.order_item_services set unit_price = 1 $$, '42501', null, 'harga layanan di nota tidak bisa diubah langsung');
select throws_ok(
  $$ update public.orders set discount = 30000 where id = (select id from tests.o) $$, '42501', null, 'diskon tidak bisa diubah langsung');

-- Isolasi toko di RPC definer
select throws_ok(
  $$ select public.add_payment('99999999-0000-0000-0000-000000000003', 1000, 'cash') $$,
  'P0002', 'Order tidak ditemukan.', 'tidak bisa bayar order toko lain');
select throws_ok(
  $$ select public.create_order('99999999-0000-0000-0000-000000000002',
       jsonb_build_array(jsonb_build_object('item_type', 'X', 'condition_agreed', true,
         'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = 'S01')))))) $$,
  '22023', 'Pelanggan tidak ditemukan. Pilih ulang pelanggan.', 'tidak bisa buat order untuk pelanggan toko lain');

-- ========== Owner ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok(
  $$ delete from public.payments where order_id = (select id from tests.o) $$, '42501', null, 'owner tidak bisa hapus pembayaran');
select throws_ok(
  $$ delete from public.orders where id = (select id from tests.o) $$, '42501', null, 'owner tidak bisa hapus order (riwayat ikut hilang)');
select is((select count(*) from public.payments where order_id = (select id from tests.o))::int, 2, 'pembayaran tetap utuh');

select * from finish();
rollback;
