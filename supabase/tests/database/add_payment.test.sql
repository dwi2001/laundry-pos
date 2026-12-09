-- RPC add_payment: DP tambahan, pelunasan, refund.
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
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

-- Order baru Rp 35.000 (S01) tanpa DP, dibuat kasir
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
create table tests.o as
  select (public.create_order('cccccccc-0000-0000-0000-000000000001',
    jsonb_build_array(jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true,
      'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = 'S01'))))))
    -> 'data' ->> 'id')::uuid as id;
grant select on tests.o to authenticated;

-- ========== Kasir ==========
select is(
  public.add_payment((select id from tests.o), 10000, 'cash') ->> 'message',
  'Pembayaran Rp 10.000 berhasil dicatat. Sisa tagihan Rp 25.000.', 'DP: pesan berisi sisa tagihan');
select is(
  (select type::text from public.payments where order_id = (select id from tests.o)), 'dp', 'bayar sebagian dicatat sebagai dp');
select throws_ok(
  $$ select public.add_payment((select id from tests.o), 30000, 'cash') $$,
  '22023', 'Pembayaran (Rp 30.000) melebihi sisa tagihan (Rp 25.000).', 'bayar melebihi sisa');
select throws_ok(
  $$ select public.add_payment((select id from tests.o), 0, 'cash') $$,
  '22023', 'Nominal harus lebih dari 0.', 'nominal 0');
select throws_ok(
  $$ select public.add_payment((select id from tests.o), 1000, null) $$,
  '22023', 'Metode pembayaran wajib dipilih (Tunai, Transfer, atau QRIS).', 'tanpa metode');
select throws_ok(
  $$ select public.add_payment(gen_random_uuid(), 1000, 'cash') $$,
  'P0002', 'Order tidak ditemukan.', 'order tidak ada');

select is(
  (public.add_payment((select id from tests.o), 25000, 'qris') ->> 'message')
    ~ '^Pelunasan Rp 25\.000 berhasil dicatat\. Order LS-[0-9]{6}-[0-9]{3} sudah lunas\.$',
  true, 'pelunasan: pesan lunas');
select is(
  (select payment_status || '|' || balance from public.order_summaries where id = (select id from tests.o)),
  'paid|0', 'status bayar jadi lunas, sisa 0');
select throws_matching(
  $$ select public.add_payment((select id from tests.o), 1000, 'cash') $$,
  '^Order LS-[0-9]{6}-[0-9]{3} sudah lunas\.$', 'order lunas tidak bisa dibayar lagi');
select throws_ok(
  $$ select public.add_payment((select id from tests.o), 5000, 'cash', p_is_refund => true, p_notes => 'Sol rusak') $$,
  '42501', 'Refund hanya bisa dilakukan owner.', 'kasir tidak boleh refund');

-- ========== Owner ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok(
  $$ select public.add_payment((select id from tests.o), 5000, 'cash', p_is_refund => true) $$,
  '22023', 'Alasan refund wajib diisi.', 'refund tanpa alasan');
select throws_ok(
  $$ select public.add_payment((select id from tests.o), 50000, 'cash', p_is_refund => true, p_notes => 'x') $$,
  '22023', 'Refund (Rp 50.000) melebihi jumlah yang sudah dibayar (Rp 35.000).', 'refund melebihi dibayar');
select is(
  (public.add_payment((select id from tests.o), 5000, 'transfer', p_is_refund => true, p_notes => 'Sol rusak') ->> 'message')
    ~ '^Refund Rp 5\.000 untuk order LS-[0-9]{6}-[0-9]{3} berhasil dicatat\.$',
  true, 'owner refund: pesan berhasil');
select is(
  (select paid || '|' || balance || '|' || payment_status from public.order_summaries where id = (select id from tests.o)),
  '30000|5000|partial', 'refund mengurangi dibayar & menambah sisa');

select * from finish();
rollback;
