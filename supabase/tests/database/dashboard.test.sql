-- RPC get_dashboard: hak akses, angka keuangan, batas terlambat & belum diambil.
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
-- Seed sudah berisi data, jadi angka diuji sebagai selisih (sesudah − sebelum).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

create schema tests;
grant usage, create on schema tests to authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tests.today() returns date language sql as $$
  select (now() at time zone (select timezone from public.stores limit 1))::date
$$;
create function tests.dash() returns jsonb language plpgsql as $$
declare v_today date := tests.today();
begin
  perform tests.login('aaaaaaaa-0000-0000-0000-000000000001');
  return public.get_dashboard(v_today, v_today);
end $$;
grant execute on all functions in schema tests to authenticated;

-- ========== Hak akses ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select throws_ok($$ select public.get_dashboard(current_date, current_date) $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'teknisi ditolak');
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$ select public.get_dashboard(current_date, current_date) $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir ditolak');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$ select public.get_dashboard(current_date, current_date - 1) $$,
  '22023', 'Periode tidak valid.', 'periode terbalik');
select throws_ok($$ select public.get_dashboard(current_date - 400, current_date) $$,
  '22023', 'Periode maksimal 1 tahun.', 'periode > 1 tahun');

-- ========== Order baru: S01 Rp 35.000, DP tunai Rp 10.000 ==========
create table tests.before as select tests.dash() as d;
grant select on tests.before to authenticated;

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
create table tests.o as
  select (public.create_order('cccccccc-0000-0000-0000-000000000001',
    jsonb_build_array(jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true,
      'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = 'S01'))))),
    p_payment => jsonb_build_object('method', 'cash', 'amount', 10000))
    -> 'data' ->> 'id')::uuid as id;
grant select on tests.o to authenticated;

create table tests.after as select tests.dash() as d;
grant select on tests.after to authenticated;

create function tests.delta(variadic p_path text[]) returns numeric language sql as $$
  select (a.d #>> p_path)::numeric - (b.d #>> p_path)::numeric from tests.after a, tests.before b
$$;
grant execute on function tests.delta(text[]) to authenticated;

select is(tests.delta('finance', 'orders'),   1::numeric,     'nota masuk +1');
select is(tests.delta('finance', 'sales'),    35000::numeric, 'nilai order +35.000');
select is(tests.delta('finance', 'cash_in'),  10000::numeric, 'uang masuk +10.000');
select is(tests.delta('finance', 'by_method', 'cash'), 10000::numeric, 'uang masuk tunai +10.000');
select is(tests.delta('receivable', 'amount'), 25000::numeric, 'piutang +25.000 (sisa tagihan)');
select is(tests.delta('queue', 'queued'),     1::numeric,     'antrean Antre +1');

-- ========== Terlambat: hari ini > estimasi selesai ==========
reset role;
update public.orders set estimated_done_on = tests.today() where id = (select id from tests.o);
reset role;
select is(((tests.dash() ->> 'overdue_count')::int - (select (d ->> 'overdue_count')::int from tests.before)),
  0, 'estimasi = hari ini belum terlambat');
reset role;
update public.orders set estimated_done_on = tests.today() - 1 where id = (select id from tests.o);
reset role;
select is(((tests.dash() ->> 'overdue_count')::int - (select (d ->> 'overdue_count')::int from tests.before)),
  1, 'estimasi kemarin → terlambat');

-- ========== Belum diambil: lewat > pickup_reminder_days (14) sejak selesai ==========
reset role;
update public.order_items set status = 'done', done_at = now() - interval '14 days'
  where order_id = (select id from tests.o);
reset role;
select is(((tests.dash() ->> 'unclaimed_count')::int - (select (d ->> 'unclaimed_count')::int from tests.before)),
  0, 'selesai 14 hari lalu belum dihitung');
reset role;
update public.order_items set done_at = now() - interval '15 days' where order_id = (select id from tests.o);
reset role;
select is(((tests.dash() ->> 'unclaimed_count')::int - (select (d ->> 'unclaimed_count')::int from tests.before)),
  1, 'selesai 15 hari lalu → belum diambil');
reset role;
select is((select (x ->> 'days')::int from jsonb_array_elements(tests.dash() -> 'unclaimed') x
           where x ->> 'order_id' = (select id::text from tests.o)), 15, 'jumlah hari belum diambil');
reset role;
select is(((tests.dash() ->> 'overdue_count')::int - (select (d ->> 'overdue_count')::int from tests.before)),
  0, 'barang selesai tidak dihitung terlambat');

-- ========== Nota batal tidak dihitung ==========
reset role;
update public.orders set cancelled_at = now() where id = (select id from tests.o);
reset role;
select is((tests.dash() #>> '{finance,sales}')::numeric, (select (d #>> '{finance,sales}')::numeric from tests.before),
  'nota batal keluar dari nilai order');

select * from finish();
rollback;
