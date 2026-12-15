-- Import CSV (owner): pelanggan, layanan, order aktif.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(20);

create schema tests;
grant usage on schema tests to authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

-- ========== Hak akses ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$ select public.import_customers('[{"name":"X","phone":"081200000001"}]') $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir tidak boleh import');

-- ========== Pelanggan ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is(public.import_customers('[
  {"name":"Andi Impor","phone":"0812-0000-0001","address":"Jl. A"},
  {"name":"Budi Duplikat","phone":"081234567890"}
]') ->> 'message', '1 pelanggan diimport, 1 dilewati karena no. WA sudah terdaftar.', 'no. WA sama dilewati');
select is((select name from public.customers where phone = '6281200000001'), 'Andi Impor', 'no. WA dinormalisasi');
select throws_ok($$ select public.import_customers('[{"name":"A","phone":"081200000002"},{"name":"B","phone":"12"}]') $$,
  '22023', 'Baris 2: no. WA "12" tidak valid.', 'error menyebut baris');
select is((select count(*)::int from public.customers where phone = '6281200000002'), 0, 'gagal = tidak ada yang tersimpan');

-- ========== Layanan ==========
select is(public.import_services('[
  {"code":"s01","name":"Fast Clean Baru","category":"shoe","price":40000,"estimated_days":1,"is_active":true},
  {"code":"X99","name":"Layanan Impor","category":"other","price":10000,"estimated_days":2,"is_active":false}
]') ->> 'message', '1 layanan baru, 1 layanan diperbarui.', 'kode lama diperbarui, kode baru ditambah');
select is((select price from public.services where code = 'S01'), 40000::numeric, 'harga S01 diperbarui');
select is((select is_active from public.services where code = 'X99'), false, 'status aktif ikut diimport');
select throws_ok($$ select public.import_services('[{"code":"Z1","name":"Z","category":"sepatu","price":1,"estimated_days":1}]') $$,
  '22023', 'Baris 1 (Z1): kategori harus Sepatu, Tas, atau Lainnya.', 'kategori tidak dikenal');

-- ========== Order aktif ==========
select is(public.import_orders('[{
  "order_number":"LS-261201-007","received_on":"2026-12-01","discount":5000,"paid":20000,"notes":"lama",
  "customer":{"name":"Citra Baru","phone":"6281300000009"},
  "items":[
    {"tag_code":"LS-261201-007-A","item_type":"Sneakers","brand":"Nike","color":"Putih","size":"42","status":"in_progress",
     "estimated_done_on":"2026-12-04","services":[{"code":"S01","price":35000,"express":false},{"code":"X99","price":null,"express":false}]},
    {"tag_code":"LS-261201-007-B","item_type":"Tas","status":"done","done_on":"2026-12-03",
     "services":[{"code":"S01","price":30000,"express":true}]}
  ]}]') ->> 'message', '1 nota (2 barang) diimport, 1 pelanggan baru.', 'order aktif diimport');

select is((select total from public.order_summaries where order_number = 'LS-261201-007'), 85000::numeric,
  'total = 35.000 + 10.000 + 30.000×1,5 − 5.000 (harga dari spreadsheet)');
select is((select paid from public.order_summaries where order_number = 'LS-261201-007'), 20000::numeric, 'sudah dibayar tercatat');
select is((select type::text || '/' || method::text from public.payments p join public.orders o on o.id = p.order_id where o.order_number = 'LS-261201-007'),
  'dp/cash', 'pembayaran sebagian = DP tunai');
select is((select estimated_done_on from public.orders where order_number = 'LS-261201-007'), '2026-12-04'::date, 'estimasi dari spreadsheet');
select is((select (received_at at time zone 'Asia/Jakarta')::date from public.orders where order_number = 'LS-261201-007'), '2026-12-01'::date, 'tgl masuk dipertahankan');
select is((select status::text || ' ' || (done_at at time zone 'Asia/Jakarta')::date from public.order_items where tag_code = 'LS-261201-007-B'),
  'done 2026-12-03', 'status & tgl selesai');
select is((select note from public.status_logs l join public.order_items i on i.id = l.order_item_id where i.tag_code = 'LS-261201-007-A'),
  'Impor dari spreadsheet', 'riwayat status ditandai impor');
reset role;
select is((select last_seq from public.order_counters where day = '2026-12-01'), 7, 'counter nota digeser agar nomor baru tidak bentrok');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is(public.import_orders('[{"order_number":"LS-261201-007","received_on":"2026-12-01","customer":{"name":"x","phone":"6281300000009"},"items":[{"item_type":"x","services":[{"code":"S01"}]}]}]') ->> 'message',
  '0 nota (0 barang) diimport, 1 nota dilewati karena sudah ada.', 'impor ulang aman');
select throws_ok($$ select public.import_orders('[{"order_number":"LS-261201-008","received_on":"2026-12-01","customer":{"name":"x","phone":"6281300000009"},"items":[{"item_type":"x","services":[{"code":"NOPE"}]}]}]') $$,
  '22023', 'Barang LS-261201-008-A: kode layanan "NOPE" tidak ada. Import layanan dulu.', 'kode layanan tidak ada');

select * from finish();
rollback;
