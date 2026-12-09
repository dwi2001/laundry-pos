-- Pesan berhasil/gagal dari RPC (yang ditampilkan apa adanya oleh frontend).
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

create schema tests;
grant usage on schema tests to anon, authenticated;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
create function tests.item(p_code text, p_agreed boolean default true, p_type text default 'Sneakers')
returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('item_type', p_type, 'condition_agreed', p_agreed,
    'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = p_code)))))
$$;
grant execute on all functions in schema tests to authenticated;

-- ========== Helper rupiah ==========
select is(private.rupiah(1250000), 'Rp 1.250.000', 'format rupiah');

-- ========== save_customer (kasir) ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');

select is(
  public.save_customer(p_name => '  Rina  ', p_phone => '0812-5555-0001', p_address => '') - 'data',
  '{"message": "Pelanggan berhasil ditambahkan."}'::jsonb, 'tambah pelanggan: pesan berhasil');
select is((select phone || '|' || name || '|' || coalesce(address, 'null') from public.customers where phone = '6281255550001'),
  '6281255550001|Rina|null', 'data dibersihkan: trim, no. HP 62…, alamat kosong → null');
select throws_ok(
  $$ select public.save_customer(p_name => 'Rina 2', p_phone => '6281255550001') $$,
  '23505', 'No. WhatsApp 081255550001 sudah terdaftar untuk pelanggan lain.', 'duplikat no. HP');
select throws_ok($$ select public.save_customer(p_name => ' ', p_phone => '081255550002') $$,
  '22023', 'Nama pelanggan wajib diisi.', 'nama kosong');
select throws_ok($$ select public.save_customer(p_name => 'X', p_phone => '12345') $$,
  '22023', 'No. WhatsApp tidak valid (contoh: 0812xxxxxxxx).', 'no. HP tidak valid');
select is(
  public.save_customer(p_id => (select id from public.customers where phone = '6281255550001'),
                       p_name => 'Rina Ubah', p_phone => '081255550001') ->> 'message',
  'Pelanggan berhasil diperbarui.', 'ubah pelanggan: pesan berhasil');
select is(
  public.save_customer(p_id => (select id from public.customers where phone = '6281255550001'),
                       p_name => 'Rina Ubah', p_phone => '081255550001') -> 'data' ->> 'name',
  'Rina Ubah', 'data balikan berisi baris terbaru');
select throws_ok(
  $$ select public.save_customer(p_id => gen_random_uuid(), p_name => 'X', p_phone => '081255550009') $$,
  'P0002', 'Pelanggan tidak ditemukan.', 'ubah pelanggan yang tidak ada');

-- ========== save_service ==========
select throws_ok(
  $$ select public.save_service(p_code => 'X01', p_name => 'X', p_category => 'shoe', p_price => 1, p_estimated_days => 1) $$,
  '42501', 'Anda tidak punya akses untuk aksi ini.', 'kasir tidak boleh menambah layanan');

select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select is(
  public.save_service(p_code => ' s99 ', p_name => 'Cuci Sandal', p_category => 'shoe', p_price => 25000, p_estimated_days => 2) - 'data',
  '{"message": "Layanan berhasil ditambahkan."}'::jsonb, 'owner tambah layanan');
select is((select code from public.services where name = 'Cuci Sandal'), 'S99', 'kode layanan di-uppercase & trim');
select throws_ok(
  $$ select public.save_service(p_code => 'S99', p_name => 'Lagi', p_category => 'shoe', p_price => 1, p_estimated_days => 1) $$,
  '23505', 'Kode layanan S99 sudah dipakai.', 'kode duplikat');
select throws_ok(
  $$ select public.save_service(p_code => 'S 1', p_name => 'X', p_category => 'shoe', p_price => 1, p_estimated_days => 1) $$,
  '22023', 'Kode layanan 1–10 karakter: huruf, angka, atau tanda minus (contoh: S01).', 'kode tidak valid');
select throws_ok(
  $$ select public.save_service(p_code => 'S98', p_name => 'X', p_category => 'shoe', p_price => -1, p_estimated_days => 1) $$,
  '22023', 'Harga tidak boleh kosong atau minus.', 'harga minus');
select is(
  public.save_service(p_id => (select id from public.services where code = 'S99'), p_code => 'S99', p_name => 'Cuci Sandal',
                      p_category => 'shoe', p_price => 25000, p_estimated_days => 2, p_is_active => false) ->> 'message',
  'Layanan berhasil diperbarui.', 'owner nonaktifkan layanan');

-- ========== create_order (owner) ==========
select is(
  (public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S01'),
     p_payment => '{"method":"qris","amount":35000}') ->> 'message') ~ '^Order LS-[0-9]{6}-[0-9]{3} berhasil disimpan\.$',
  true, 'order: pesan berhasil berisi nomor nota');
select is(
  (select p.type::text from public.payments p join public.orders o on o.id = p.order_id
    where o.order_number = (select max(order_number) from public.orders)), 'settlement',
  'bayar penuh → backend mencatat sebagai pelunasan');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S01'), p_discount => 50000) $$,
  '22023', 'Diskon (Rp 50.000) melebihi subtotal (Rp 35.000).', 'diskon melebihi subtotal');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S01'), p_payment => '{"method":"cash","amount":40000}') $$,
  '22023', 'Pembayaran (Rp 40.000) melebihi total (Rp 35.000).', 'bayar melebihi total');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S01'), p_payment => '{"method":"emas","amount":1000}') $$,
  '22023', 'Metode pembayaran wajib dipilih (Tunai, Transfer, atau QRIS).', 'metode bayar tidak valid');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S01', false)) $$,
  '22023', 'Kondisi awal barang A belum disetujui pelanggan.', 'kondisi awal belum disetujui');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S99')) $$,
  '22023', 'Layanan "Cuci Sandal" sudah nonaktif. Muat ulang halaman lalu pilih layanan lain.', 'layanan nonaktif');
select throws_ok(
  $$ select public.create_order('cccccccc-0000-0000-0000-000000000001', tests.item('S01', true, ' ')) $$,
  '22023', 'Jenis barang A wajib diisi.', 'jenis barang kosong');

select * from finish();
rollback;
