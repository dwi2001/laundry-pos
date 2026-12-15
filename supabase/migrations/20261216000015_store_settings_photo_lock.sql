-- =============================================================================
-- 1. Foto barang = bukti kondisi: tidak bisa dihapus manual setelah tersimpan,
--    kecuali oleh pengunggahnya sendiri dalam 10 menit (salah foto / buram).
--    Selebihnya hanya dihapus otomatis 14 hari setelah barang Diambil / Batal.
-- 2. Pengaturan toko (owner) lewat RPC: identitas, aturan, catatan kaki nota, template WA.
-- =============================================================================

-- ---------- 1. Kunci foto ----------
-- Hapus langsung lewat Storage API ditutup untuk semua user; file dari foto yang
-- dibatalkan dibersihkan cleanup-photos sebagai file yatim (service role).
drop policy item_photos_storage_delete on storage.objects;

create or replace function public.delete_item_photo(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.item_photos;
begin
  perform private.require_role('owner', 'cashier', 'technician');
  select * into v_row from public.item_photos where id = p_id and store_id = private.current_store_id();
  if not found then
    raise exception 'Foto tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_row.created_by is distinct from (select auth.uid()) or v_row.created_at < now() - interval '10 minutes' then
    raise exception 'Foto sudah terkunci sebagai bukti kondisi barang. Foto dihapus otomatis 14 hari setelah barang diambil.'
      using errcode = '42501';
  end if;
  delete from public.item_photos where id = v_row.id;
  return jsonb_build_object('message', 'Foto dibatalkan.', 'data', to_jsonb(v_row));
end;
$$;

-- File yatim: sebelumnya baru dibersihkan setelah 1 hari; cukup 1 jam (upload yang
-- sedang berjalan selesai dalam hitungan detik).
create or replace function public.orphan_photo_objects(p_limit int default 500)
returns table (name text)
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'item-photos'
    and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.item_photos p where p.storage_key = o.name)
  limit p_limit
$$;
revoke all on function public.orphan_photo_objects(int) from public, anon, authenticated;
grant execute on function public.orphan_photo_objects(int) to service_role;

-- ---------- 2. Pengaturan toko ----------
alter table public.stores
  add column payment_info   text,
  add column receipt_footer text,
  -- { "receipt": "...", "ready": "...", "reminder": "..." }; kunci kosong/tidak ada = pakai default aplikasi.
  -- (Nanti bisa diwariskan dari lapis brand: default aplikasi → brand → cabang.)
  add column wa_templates   jsonb not null default '{}'::jsonb
    check (jsonb_typeof(wa_templates) = 'object');

-- Tulis hanya lewat RPC (konsisten dengan tabel lain).
revoke update on public.stores from authenticated;
drop policy stores_update on public.stores;

-- p: { name, phone, address, payment_info, receipt_footer, order_prefix, express_surcharge (0.5 = 50%),
--      pickup_reminder_days, wa_templates: { receipt, ready, reminder } }
create function public.update_store_settings(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_prefix   text := upper(trim(coalesce(p ->> 'order_prefix', '')));
  v_rate     numeric;
  v_days     int;
  v_phone    text := nullif(private.normalize_phone(p ->> 'phone'), '');
  v_tpl      jsonb := coalesce(p -> 'wa_templates', '{}'::jsonb);
  v_key      text;
  v_row      public.stores;
begin
  perform private.require_role('owner');

  if length(trim(coalesce(p ->> 'name', ''))) = 0 then
    raise exception 'Nama toko wajib diisi.' using errcode = '22023';
  end if;
  if length(trim(p ->> 'name')) > 60 then
    raise exception 'Nama toko maksimal 60 karakter.' using errcode = '22023';
  end if;
  if v_phone is not null and v_phone !~ '^62[0-9]{7,13}$' then
    raise exception 'No. WA toko tidak valid.' using errcode = '22023';
  end if;
  if v_prefix !~ '^[A-Z0-9]{1,6}$' then
    raise exception 'Prefix nota harus 1–6 huruf/angka (mis. LS).' using errcode = '22023';
  end if;
  begin
    v_rate := (p ->> 'express_surcharge')::numeric;
    v_days := (p ->> 'pickup_reminder_days')::int;
  exception when others then
    raise exception 'Biaya express / batas hari tidak valid.' using errcode = '22023';
  end;
  if v_rate is null or v_rate < 0 or v_rate > 3 then
    raise exception 'Biaya express harus 0–300%%.' using errcode = '22023';
  end if;
  if v_days is null or v_days < 1 or v_days > 365 then
    raise exception 'Batas hari belum diambil harus 1–365.' using errcode = '22023';
  end if;
  if jsonb_typeof(v_tpl) <> 'object' then
    raise exception 'Template WA tidak valid.' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(v_tpl) loop
    if v_key not in ('receipt', 'ready', 'reminder') then
      raise exception 'Template WA "%" tidak dikenal.', v_key using errcode = '22023';
    end if;
    if jsonb_typeof(v_tpl -> v_key) <> 'string' or length(v_tpl ->> v_key) > 2000 then
      raise exception 'Template WA maksimal 2000 karakter.' using errcode = '22023';
    end if;
  end loop;
  -- Template kosong = kembali ke default aplikasi.
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into v_tpl
  from jsonb_each(v_tpl) where length(trim(value #>> '{}')) > 0;

  update public.stores
     set name                 = trim(p ->> 'name'),
         phone                = v_phone,
         address              = nullif(trim(p ->> 'address'), ''),
         payment_info         = nullif(trim(p ->> 'payment_info'), ''),
         receipt_footer       = nullif(trim(p ->> 'receipt_footer'), ''),
         order_prefix         = v_prefix,
         express_surcharge    = v_rate,
         pickup_reminder_days = v_days,
         wa_templates         = v_tpl
   where id = v_store_id
  returning * into v_row;

  return jsonb_build_object('message', 'Pengaturan toko tersimpan.', 'data', to_jsonb(v_row));
end;
$$;
revoke all on function public.update_store_settings(jsonb) from public, anon;
grant execute on function public.update_store_settings(jsonb) to authenticated;
