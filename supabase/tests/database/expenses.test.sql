-- RPC save_expense / delete_expense + kunci tulis langsung.
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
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
grant execute on all functions in schema tests to authenticated;

-- ========== Kasir ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
create table tests.e as
  select (public.save_expense('material', 45000, null, 'Sabun & sikat') -> 'data' ->> 'id')::uuid as id;
grant select on tests.e to authenticated;

select is((select amount || '|' || created_by from public.expenses where id = (select id from tests.e)),
  '45000|aaaaaaaa-0000-0000-0000-000000000002', 'kasir mencatat; created_by = kasir');
select is((select spent_on from public.expenses where id = (select id from tests.e)),
  (now() at time zone 'Asia/Jakarta')::date, 'tanggal kosong → hari ini (zona toko)');
select is(public.save_expense('rent', 1000000) ->> 'message',
  'Pengeluaran Rp 1.000.000 (Sewa) berhasil dicatat.', 'pesan berisi nominal & kategori');
select throws_ok($$ select public.save_expense('material', 0) $$,
  '22023', 'Nominal harus lebih dari 0.', 'nominal 0');
select throws_ok($$ select public.save_expense(null, 1000) $$,
  '22023', 'Kategori pengeluaran wajib dipilih.', 'tanpa kategori');
select throws_ok($$ select public.save_expense('material', 1000, current_date + 2) $$,
  '22023', 'Tanggal pengeluaran tidak boleh di masa depan.', 'tanggal masa depan');
select throws_ok($$ select public.save_expense('other', 1000, null, '  ') $$,
  '22023', 'Keterangan wajib diisi untuk kategori Lainnya.', 'Lainnya tanpa keterangan');
select throws_ok($$ select public.save_expense('material', 50000, null, null, (select id from tests.e)) $$,
  '42501', 'Hanya owner yang bisa mengubah pengeluaran.', 'kasir tidak boleh mengubah');
select throws_ok($$ select public.delete_expense((select id from tests.e)) $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir tidak boleh menghapus');
select throws_ok($$ insert into public.expenses (category, amount) values ('material', 1000) $$,
  '42501', null, 'insert langsung ditolak');
select throws_ok($$ update public.expenses set amount = 1 where id = (select id from tests.e) $$,
  '42501', null, 'update langsung ditolak');

-- ========== Teknisi ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select throws_ok($$ select public.save_expense('material', 1000) $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'teknisi tidak boleh mencatat');
select is((select count(*)::int from public.expenses), 0, 'teknisi tidak melihat pengeluaran');

-- ========== Owner ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is(public.save_expense('material', 50000, current_date - 1, 'Sabun', (select id from tests.e)) ->> 'message',
  'Pengeluaran Rp 50.000 (Bahan) berhasil diperbarui.', 'owner mengubah');
select is((select amount || '|' || created_by from public.expenses where id = (select id from tests.e)),
  '50000|aaaaaaaa-0000-0000-0000-000000000002', 'pencatat awal tidak berubah');
select is(public.delete_expense((select id from tests.e)) ->> 'message',
  'Pengeluaran Rp 50.000 (Bahan) dihapus.', 'owner menghapus');
select throws_ok($$ select public.delete_expense((select id from tests.e)) $$,
  'P0002', 'Pengeluaran tidak ditemukan.', 'hapus yang sudah tidak ada');

select * from finish();
rollback;
