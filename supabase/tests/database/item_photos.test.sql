-- Foto barang: RPC add/delete, kunci tulis langsung, dan aturan hapus otomatis 14 hari.
-- Jalankan: pnpm db:test   (butuh `pnpm db:start` + seed lokal)
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(19);

create schema tests;
grant usage, create on schema tests to authenticated, service_role;
create function tests.login(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;
grant execute on all functions in schema tests to authenticated;

-- Order baru 1 barang (kasir)
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
create table tests.o as
  select (public.create_order('cccccccc-0000-0000-0000-000000000001',
    jsonb_build_array(jsonb_build_object('item_type', 'Sneakers', 'condition_agreed', true,
      'services', jsonb_build_array(jsonb_build_object('service_id', (select id from public.services where code = 'S01'))))))
    -> 'data' ->> 'id')::uuid as id;
create table tests.i as
  select oi.id, oi.store_id, oi.tag_code from public.order_items oi where oi.order_id = (select id from tests.o);
grant select on tests.i to authenticated, service_role;

-- File "terupload" (insert langsung ke storage.objects sebagai postgres)
reset role;
create table tests.k as select (select store_id || '/' || id from tests.i) || '/a.webp' as key;
grant select on tests.k to authenticated, service_role;
insert into storage.objects (bucket_id, name) values ('item-photos', (select key from tests.k));

-- ========== Teknisi boleh menambah foto ==========
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select is(
  public.add_item_photo((select id from tests.i), 'after', (select key from tests.k)) ->> 'message',
  'Foto sesudah barang ' || (select tag_code from tests.i) || ' tersimpan.', 'teknisi mencatat foto sesudah');
select throws_ok($$ select public.add_item_photo((select id from tests.i), 'before', (select store_id || '/' || id from tests.i) || '/belum-ada.webp') $$,
  '22023', 'File foto belum terupload. Coba lagi.', 'file belum ada di storage');
select throws_ok($$ select public.add_item_photo((select id from tests.i), 'before', 'toko-lain/x/a.webp') $$,
  '22023', 'Lokasi file foto tidak valid.', 'path di luar folder toko/barang');
select throws_ok($$ select public.add_item_photo(gen_random_uuid(), 'before', 'x') $$,
  'P0002', 'Barang tidak ditemukan.', 'barang tidak ada');
select throws_ok($$ insert into public.item_photos (order_item_id, kind, storage_key) values ((select id from tests.i), 'before', 'x') $$,
  '42501', null, 'insert langsung ditolak');
-- Foto = bukti: selain pengunggah (dalam 10 menit) tidak ada yang bisa menghapus, termasuk owner.
select tests.login('aaaaaaaa-0000-0000-0000-000000000002');
select throws_ok($$ select public.delete_item_photo((select id from public.item_photos where order_item_id = (select id from tests.i))) $$,
  '42501', 'Foto sudah terkunci sebagai bukti kondisi barang. Foto dihapus otomatis 14 hari setelah barang diambil.',
  'kasir tidak bisa menghapus foto orang lain');
select tests.login('aaaaaaaa-0000-0000-0000-000000000001');
select throws_ok($$ select public.delete_item_photo((select id from public.item_photos where order_item_id = (select id from tests.i))) $$,
  '42501', null, 'owner pun tidak bisa menghapus foto orang lain');
reset role;
select is((select count(*)::int from pg_policies where schemaname = 'storage' and tablename = 'objects' and cmd = 'DELETE'
             and policyname like 'item_photos%'), 0, 'tidak ada policy hapus file langsung di Storage');
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');

-- ========== Fungsi cleanup hanya untuk service role ==========
select throws_ok($$ select * from public.photos_due_for_cleanup() $$, '42501', null, 'authenticated tidak bisa memanggil cleanup');

-- ========== Aturan 14 hari ==========
reset role;
set local role service_role;
select is((select count(*)::int from public.photos_due_for_cleanup() where storage_key = (select key from tests.k)), 0,
  'barang masih antre: foto tidak dihapus');

reset role;
update public.order_items set status = 'done', done_at = now() - interval '30 days' where id = (select id from tests.i);
set local role service_role;
select is((select count(*)::int from public.photos_due_for_cleanup() where storage_key = (select key from tests.k)), 0,
  'selesai tapi belum diambil (30 hari): foto tidak dihapus');

reset role;
update public.order_items set status = 'complaint' where id = (select id from tests.i);
set local role service_role;
select is((select count(*)::int from public.photos_due_for_cleanup() where storage_key = (select key from tests.k)), 0,
  'komplain: foto tidak dihapus');

reset role;
update public.order_items set status = 'picked_up', picked_up_at = now() - interval '13 days' where id = (select id from tests.i);
set local role service_role;
select is((select count(*)::int from public.photos_due_for_cleanup() where storage_key = (select key from tests.k)), 0,
  'diambil 13 hari lalu: belum dihapus');

reset role;
update public.order_items set picked_up_at = now() - interval '15 days' where id = (select id from tests.i);
set local role service_role;
select is((select count(*)::int from public.photos_due_for_cleanup() where storage_key = (select key from tests.k)), 1,
  'diambil 15 hari lalu: dihapus');

reset role;
update public.order_items set status = 'cancelled', picked_up_at = null where id = (select id from tests.i);
update public.status_logs set changed_at = now() - interval '20 days'
  where order_item_id = (select id from tests.i) and to_status = 'cancelled';
set local role service_role;
select is((select count(*)::int from public.photos_due_for_cleanup() where storage_key = (select key from tests.k)), 1,
  'batal 20 hari lalu: dihapus');

-- ========== Pengunggah membatalkan (≤ 10 menit) ==========
reset role;
update public.item_photos set created_at = now() - interval '11 minutes' where storage_key = (select key from tests.k);
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select throws_ok($$ select public.delete_item_photo((select id from public.item_photos where storage_key = (select key from tests.k))) $$,
  '42501', null, 'lewat 10 menit: pengunggah pun tidak bisa menghapus');
reset role;
update public.item_photos set created_at = now() - interval '2 minutes' where storage_key = (select key from tests.k);
select tests.login('aaaaaaaa-0000-0000-0000-000000000003');
select is(public.delete_item_photo((select id from public.item_photos where storage_key = (select key from tests.k))) ->> 'message',
  'Foto dibatalkan.', 'pengunggah membatalkan fotonya dalam 10 menit');

-- File tanpa catatan = orphan (setelah 1 hari)
reset role;
update storage.objects set created_at = now() - interval '2 hours' where name = (select key from tests.k);
set local role service_role;
select is((select count(*)::int from public.orphan_photo_objects() where name = (select key from tests.k)), 1,
  'file tanpa catatan > 1 jam terdeteksi orphan');
select is(public.delete_photo_records(array[gen_random_uuid()]), 0, 'delete_photo_records aman untuk id yang tidak ada');

select * from finish();
rollback;
