-- Pengaturan toko (owner) lewat RPC update_store_settings.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

create schema tests;
grant usage on schema tests to authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

create function tests.settings(p_patch jsonb) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Toko Uji', 'phone', '0812-3456-7890', 'address', 'Jl. Uji', 'payment_info', 'BCA 123',
    'receipt_footer', 'Komplain maks. 3 hari', 'order_prefix', 'lsu', 'express_surcharge', 0.4, 'pickup_reminder_days', 10,
    'wa_templates', jsonb_build_object('ready', 'Halo {pelanggan}', 'reminder', '   ')) || p_patch
$$;
grant execute on function tests.settings(jsonb) to authenticated;

select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$ select public.update_store_settings(tests.settings('{}')) $$, '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir tidak boleh');
select throws_ok($$ update public.stores set name = 'x' $$, '42501', null, 'update langsung ditolak');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is(public.update_store_settings(tests.settings('{}')) ->> 'message', 'Pengaturan toko tersimpan.', 'owner menyimpan');
select is((select row(name, phone, order_prefix, express_surcharge, pickup_reminder_days, payment_info)::text from public.stores),
  row('Toko Uji', '6281234567890', 'LSU', 0.4000, 10, 'BCA 123')::text, 'nilai tersimpan & dinormalisasi');
select is((select wa_templates from public.stores), '{"ready": "Halo {pelanggan}"}'::jsonb, 'template kosong = kembali ke default');
select throws_ok($$ select public.update_store_settings(tests.settings('{"order_prefix":"LS 1"}')) $$, '22023',
  'Prefix nota harus 1–6 huruf/angka (mis. LS).', 'prefix tidak valid');
select throws_ok($$ select public.update_store_settings(tests.settings('{"express_surcharge":5}')) $$, '22023',
  'Biaya express harus 0–300%.', 'express di luar batas');
select throws_ok($$ select public.update_store_settings(tests.settings('{"wa_templates":{"promo":"x"}}')) $$, '22023',
  'Template WA "promo" tidak dikenal.', 'kunci template tidak dikenal');
select throws_ok($$ select public.update_store_settings(tests.settings('{"name":" "}')) $$, '22023', 'Nama toko wajib diisi.', 'nama wajib');

select * from finish();
rollback;
