-- RPC set_item_status: alur status, alasan wajib, ambil hanya jika lunas.
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

create schema tests;
grant usage, create on schema tests to authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

-- Order Rp 35.000 (1 barang S01), DP 10.000, dibuat kasir
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
create table tests.o as
  select (r -> 'data' ->> 'id')::uuid as id, r -> 'data' ->> 'order_number' as num
  from (select public.create_order('cccccccc-0000-0000-0000-000000000001',
    jsonb_build_array(jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true,
      'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = 'S01'))))),
    p_payment => '{"method":"cash","amount":10000}') as r) x;
create table tests.i as select id from public.order_items where order_id = (select id from tests.o);
grant select on tests.o, tests.i to authenticated;

-- ========== Teknisi ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select is(
  public.set_item_status((select id from tests.i), 'in_progress') ->> 'message',
  'Barang ' || (select num from tests.o) || '-A → Dikerjakan.', 'teknisi: Antre → Dikerjakan, pesan dari backend');
select is(
  (select assigned_to::text from public.order_items where id = (select id from tests.i)),
  'aaaaaaaa-0000-0000-0000-000000000003', 'teknisi yang mengerjakan tercatat');
select throws_ok(
  $$ select public.set_item_status((select id from tests.i), 'in_progress') $$,
  '22023', (select format('Barang %s-A sudah berstatus Dikerjakan.', num) from tests.o), 'status sama ditolak');
select throws_ok(
  $$ select public.set_item_status((select id from tests.i), 'done') $$,
  '22023', (select format('Status barang %s-A tidak bisa diubah dari Dikerjakan ke Selesai.', num) from tests.o),
  'lompat QC ditolak');
select lives_ok($$ select public.set_item_status((select id from tests.i), 'qc') $$, 'Dikerjakan → QC');
select lives_ok($$ select public.set_item_status((select id from tests.i), 'in_progress', 'Noda masih ada') $$,
  'QC gagal → kembali Dikerjakan');
select lives_ok($$ select public.set_item_status((select id from tests.i), 'qc') $$, 'Dikerjakan → QC lagi');
select lives_ok($$ select public.set_item_status((select id from tests.i), 'done') $$, 'QC → Selesai');
select ok((select done_at is not null from public.order_items where id = (select id from tests.i)), 'done_at terisi');
select throws_ok(
  $$ select public.set_item_status((select id from tests.i), 'picked_up') $$,
  '42501', 'Hanya owner/kasir yang bisa menandai barang diambil.', 'teknisi tidak bisa menandai Diambil');

-- ========== Kasir ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok(
  $$ select public.set_item_status((select id from tests.i), 'picked_up') $$,
  '22023', (select format('Order %s belum lunas (sisa Rp 25.000). Lunasi dulu sebelum barang diambil.', num) from tests.o),
  'belum lunas tidak bisa diambil');
select lives_ok($$ select public.add_payment((select id from tests.o), 25000, 'qris') $$, 'pelunasan');
select is(
  public.set_item_status((select id from tests.i), 'picked_up') ->> 'message',
  'Barang ' || (select num from tests.o) || '-A → Diambil.', 'sudah lunas → Diambil');
select throws_ok(
  $$ select public.set_item_status((select id from tests.i), 'complaint') $$,
  '22023', 'Alasan komplain wajib diisi.', 'komplain tanpa alasan ditolak');
select lives_ok($$ select public.set_item_status((select id from tests.i), 'complaint', 'Sol masih kuning') $$,
  'komplain dengan alasan');
select results_eq(
  $$ select to_status::text || coalesce(':' || note, '') from public.status_logs
     where order_item_id = (select id from tests.i) order by id $$,
  $$ values ('queued'), ('in_progress'), ('qc'), ('in_progress:Noda masih ada'), ('qc'), ('done'), ('picked_up'),
            ('complaint:Sol masih kuning') $$,
  'riwayat status lengkap beserta alasan');

select * from finish();
rollback;
