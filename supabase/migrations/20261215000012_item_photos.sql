-- =============================================================================
-- Foto barang (sebelum / sesudah / kerusakan) di Supabase Storage (gratis 1 GB).
--   Bucket privat `item-photos`, path: {store_id}/{order_item_id}/{uuid}.webp
--   Upload langsung ke Storage (RLS per toko) → catat lewat RPC add_item_photo.
--   Hapus: RPC delete_item_photo (owner/kasir) → frontend menghapus file di Storage.
-- Aturan simpan: foto dihapus otomatis 14 hari setelah barang Diambil / Batal
-- (Edge Function cleanup-photos, memakai photos_due_for_cleanup di bawah).
-- Foto TIDAK dihapus selama barang masih aktif, belum diambil, atau Komplain.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', false, 1048576, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------- Storage RLS ----------
-- Folder 1 = store_id, folder 2 = order_item_id milik toko itu.
create policy item_photos_storage_select on storage.objects for select to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select private.current_store_id())::text);

create policy item_photos_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select private.current_store_id())::text
    and exists (
      select 1 from public.order_items oi
      where oi.id::text = (storage.foldername(name))[2] and oi.store_id = (select private.current_store_id())
    )
  );

create policy item_photos_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'item-photos'
    and (storage.foldername(name))[1] = (select private.current_store_id())::text
    and (select private.has_role('owner', 'cashier'))
  );

-- ---------- Catat foto ----------
create function public.add_item_photo(p_item_id uuid, p_kind public.photo_kind, p_storage_key text)
returns jsonb
language plpgsql
security definer   -- izin INSERT langsung dicabut di bawah; toko & role dicek manual
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_item     public.order_items;
  v_row      public.item_photos;
begin
  perform private.require_role('owner', 'cashier', 'technician');

  select * into v_item from public.order_items where id = p_item_id and store_id = v_store_id;
  if not found then
    raise exception 'Barang tidak ditemukan.' using errcode = 'P0002';
  end if;
  if p_kind is null then
    raise exception 'Jenis foto wajib dipilih.' using errcode = '22023';
  end if;
  if p_storage_key is null or p_storage_key not like v_store_id || '/' || p_item_id || '/%' then
    raise exception 'Lokasi file foto tidak valid.' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'item-photos' and name = p_storage_key) then
    raise exception 'File foto belum terupload. Coba lagi.' using errcode = '22023';
  end if;
  if (select count(*) from public.item_photos where order_item_id = p_item_id) >= 12 then
    raise exception 'Maksimal 12 foto per barang. Hapus foto lama dulu.' using errcode = '22023';
  end if;

  insert into public.item_photos (store_id, order_item_id, kind, storage_key, created_by)
  values (v_store_id, p_item_id, p_kind, p_storage_key, auth.uid())
  returning * into v_row;

  return jsonb_build_object(
    'message', format('Foto %s barang %s tersimpan.',
                      case p_kind when 'before' then 'sebelum' when 'after' then 'sesudah' else 'kerusakan' end,
                      v_item.tag_code),
    'data', to_jsonb(v_row)
  );
end;
$$;

-- ---------- Hapus catatan foto (file dihapus frontend lewat Storage API) ----------
create function public.delete_item_photo(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.item_photos;
begin
  perform private.require_role('owner', 'cashier');
  delete from public.item_photos where id = p_id and store_id = private.current_store_id()
  returning * into v_row;
  if not found then
    raise exception 'Foto tidak ditemukan.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('message', 'Foto dihapus.', 'data', to_jsonb(v_row));
end;
$$;

-- ---------- Untuk Edge Function cleanup-photos (service role saja) ----------
-- Foto barang yang sudah Diambil / Batal lebih dari p_days hari.
create function public.photos_due_for_cleanup(p_days int default 14, p_limit int default 500)
returns table (id uuid, storage_key text)
language sql
stable
security definer
set search_path = ''
as $$
  select ph.id, ph.storage_key
  from public.item_photos ph
  join public.order_items oi on oi.id = ph.order_item_id
  where (oi.status = 'picked_up' and oi.picked_up_at < now() - make_interval(days => p_days))
     or (oi.status = 'cancelled' and coalesce(
           (select max(l.changed_at) from public.status_logs l where l.order_item_id = oi.id and l.to_status = 'cancelled'),
           oi.updated_at) < now() - make_interval(days => p_days))
  order by ph.created_at
  limit p_limit
$$;

-- File di bucket tanpa catatan item_photos (upload gagal di tengah / hapus yang tidak tuntas), umur > 1 hari.
create function public.orphan_photo_objects(p_limit int default 500)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'item-photos'
    and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.item_photos ph where ph.storage_key = o.name)
  order by o.created_at
  limit p_limit
$$;

create function public.delete_photo_records(p_ids uuid[])
returns int
language sql
security definer
set search_path = ''
as $$
  with d as (delete from public.item_photos where id = any (p_ids) returning 1)
  select count(*)::int from d
$$;

revoke execute on function public.add_item_photo(uuid, public.photo_kind, text) from public, anon;
revoke execute on function public.delete_item_photo(uuid) from public, anon;
grant execute on function public.add_item_photo(uuid, public.photo_kind, text) to authenticated;
grant execute on function public.delete_item_photo(uuid) to authenticated;

revoke execute on function public.photos_due_for_cleanup(int, int) from public, anon, authenticated;
revoke execute on function public.orphan_photo_objects(int) from public, anon, authenticated;
revoke execute on function public.delete_photo_records(uuid[]) from public, anon, authenticated;
grant execute on function public.photos_due_for_cleanup(int, int) to service_role;
grant execute on function public.orphan_photo_objects(int) to service_role;
grant execute on function public.delete_photo_records(uuid[]) to service_role;

-- ---------- Cabut izin tulis langsung ----------
revoke insert, delete on public.item_photos from authenticated, anon;
drop policy item_photos_insert on public.item_photos;
drop policy item_photos_delete on public.item_photos;
