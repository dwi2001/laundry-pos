-- RPC list_staff / update_staff + kunci tulis langsung ke profiles.
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

create schema tests;
grant usage, create on schema tests to authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

-- ========== Kasir / teknisi ditolak ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$ select * from public.list_staff() $$, '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir tidak bisa melihat daftar akun');
select throws_ok($$ select public.update_staff('aaaaaaaa-0000-0000-0000-000000000002', 'Kasir', 'owner', true) $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir tidak bisa menaikkan role sendiri');
select throws_ok($$ update public.profiles set role = 'owner' where id = auth.uid() $$,
  '42501', null, 'update langsung ke profiles ditolak');

-- ========== Owner ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is((select count(*)::int from public.list_staff() where id::text like 'aaaaaaaa-%'), 3, 'owner melihat 3 akun seed');
select is((select email from public.list_staff() where role = 'technician'), 'teknisi@laundry.local', 'email ikut tampil');

select is(public.update_staff('aaaaaaaa-0000-0000-0000-000000000003', ' Teknisi Andi ', 'technician', true) ->> 'message',
  'Akun Teknisi Andi berhasil diperbarui.', 'ubah nama');
select is(public.update_staff('aaaaaaaa-0000-0000-0000-000000000003', 'Teknisi Andi', 'technician', false) ->> 'message',
  'Akun Teknisi Andi dinonaktifkan. Akun ini tidak bisa lagi mengakses data toko.', 'nonaktifkan');
select is(public.update_staff('aaaaaaaa-0000-0000-0000-000000000003', 'Teknisi Andi', 'technician', true) ->> 'message',
  'Akun Teknisi Andi diaktifkan kembali.', 'aktifkan kembali');
select throws_ok($$ select public.update_staff('aaaaaaaa-0000-0000-0000-000000000001', 'Owner', 'cashier', true) $$,
  '42501', 'Anda tidak bisa mengubah role atau menonaktifkan akun sendiri.', 'owner tidak bisa turunkan role sendiri');
select throws_ok($$ select public.update_staff('aaaaaaaa-0000-0000-0000-000000000001', 'Owner', 'owner', false) $$,
  '42501', 'Anda tidak bisa mengubah role atau menonaktifkan akun sendiri.', 'owner tidak bisa nonaktifkan diri');
select throws_ok($$ select public.update_staff(gen_random_uuid(), 'X', 'cashier', true) $$,
  'P0002', 'Akun tidak ditemukan.', 'akun tidak ada');

-- Trigger profil: Admin API mengisi app_metadata lewat UPDATE setelah INSERT
reset role;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
values ('bbbbbbbb-0000-0000-0000-000000000009', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
        'baru@laundry.local', '{"provider":"email"}', '{"full_name":"Staf Baru"}');
update auth.users set raw_app_meta_data = raw_app_meta_data
  || jsonb_build_object('store_id', '11111111-1111-1111-1111-111111111111', 'role', 'technician')
  where id = 'bbbbbbbb-0000-0000-0000-000000000009';
select is((select full_name || '|' || role from public.profiles where id = 'bbbbbbbb-0000-0000-0000-000000000009'),
  'Staf Baru|technician', 'profil terbuat saat app_metadata diisi lewat UPDATE');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');

-- Akun nonaktif kehilangan akses data
select public.update_staff('aaaaaaaa-0000-0000-0000-000000000002', 'Kasir', 'cashier', false);
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select is((select count(*)::int from public.orders), 0, 'kasir nonaktif tidak melihat order');

select * from finish();
rollback;
