-- =============================================================================
-- Alur status barang (board antrean) dengan pesan dari backend.
--   set_item_status → { message, data: order_items }
-- Aturan:
--   - Hanya transisi yang sah (lihat private.item_status_next).
--   - Komplain & Batal wajib alasan (tersimpan di status_logs.note).
--   - Diambil hanya oleh owner/kasir dan hanya jika order sudah lunas.
-- =============================================================================

create function private.item_status_label(p public.item_status)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p
    when 'queued'      then 'Antre'
    when 'in_progress' then 'Dikerjakan'
    when 'qc'          then 'Cek kualitas'
    when 'done'        then 'Selesai'
    when 'picked_up'   then 'Diambil'
    when 'complaint'   then 'Komplain'
    when 'cancelled'   then 'Batal'
  end
$$;

-- Status tujuan yang sah dari tiap status (termasuk mundur untuk koreksi/kerja ulang).
create function private.item_status_next(p public.item_status)
returns public.item_status[]
language sql
immutable
set search_path = ''
as $$
  select case p
    when 'queued'      then array['in_progress', 'cancelled']
    when 'in_progress' then array['qc', 'queued', 'cancelled']
    when 'qc'          then array['done', 'in_progress']
    when 'done'        then array['picked_up', 'qc', 'complaint']
    when 'picked_up'   then array['complaint']
    when 'complaint'   then array['in_progress', 'done']
    when 'cancelled'   then array[]::text[]
  end::public.item_status[]
$$;

revoke all on function private.item_status_label(public.item_status) from public;
revoke all on function private.item_status_next(public.item_status) from public;
grant execute on function private.item_status_label(public.item_status) to authenticated;
grant execute on function private.item_status_next(public.item_status) to authenticated;

drop function public.set_item_status(uuid, public.item_status, text);

create function public.set_item_status(
  p_item_id uuid,
  p_status  public.item_status,
  p_note    text default null
)
returns jsonb
language plpgsql
security definer   -- teknisi tidak punya izin UPDATE tabel; akses dicek manual di sini
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_role     public.user_role := private.current_user_role();
  v_item     public.order_items;
  v_balance  numeric;
  v_number   text;
begin
  if v_store_id is null then
    raise exception 'Anda tidak punya akses untuk aksi ini.' using errcode = '42501';
  end if;
  if p_status is null then
    raise exception 'Status tujuan wajib dipilih.' using errcode = '22023';
  end if;

  select * into v_item from public.order_items
   where id = p_item_id and store_id = v_store_id
   for update;
  if not found then
    raise exception 'Barang tidak ditemukan.' using errcode = 'P0002';
  end if;

  if v_role = 'technician' and p_status in ('picked_up', 'cancelled') then
    raise exception 'Hanya owner/kasir yang bisa menandai barang %.', lower(private.item_status_label(p_status))
      using errcode = '42501';
  end if;
  if v_item.status = p_status then
    raise exception 'Barang % sudah berstatus %.', v_item.tag_code, private.item_status_label(p_status)
      using errcode = '22023';
  end if;
  if not (p_status = any (private.item_status_next(v_item.status))) then
    raise exception 'Status barang % tidak bisa diubah dari % ke %.', v_item.tag_code,
      private.item_status_label(v_item.status), private.item_status_label(p_status) using errcode = '22023';
  end if;
  if p_status in ('complaint', 'cancelled') and length(trim(coalesce(p_note, ''))) = 0 then
    raise exception 'Alasan % wajib diisi.', lower(private.item_status_label(p_status)) using errcode = '22023';
  end if;

  if p_status = 'picked_up' then
    select o.order_number,
           (select coalesce(sum(ois.line_total), 0)
              from public.order_items oi
              join public.order_item_services ois on ois.order_item_id = oi.id
             where oi.order_id = o.id and oi.status <> 'cancelled')
           - o.discount
           - (select coalesce(sum(case when p.type = 'refund' then -p.amount else p.amount end), 0)
                from public.payments p where p.order_id = o.id)
      into v_number, v_balance
      from public.orders o
     where o.id = v_item.order_id;
    if v_balance > 0 then
      raise exception 'Order % belum lunas (sisa %). Lunasi dulu sebelum barang diambil.',
        v_number, private.rupiah(v_balance) using errcode = '22023';
    end if;
  end if;

  perform set_config('app.status_note', coalesce(trim(p_note), ''), true);

  update public.order_items
     set status       = p_status,
         done_at      = case when p_status = 'done' then now() else done_at end,
         picked_up_at = case when p_status = 'picked_up' then now() else picked_up_at end,
         assigned_to  = case when v_role = 'technician' and assigned_to is null
                             then (select auth.uid()) else assigned_to end
   where id = v_item.id
  returning * into v_item;

  return jsonb_build_object(
    'message', format('Barang %s → %s.', v_item.tag_code, private.item_status_label(p_status)),
    'data', to_jsonb(v_item)
  );
end;
$$;

revoke execute on function public.set_item_status(uuid, public.item_status, text) from public, anon;
grant execute on function public.set_item_status(uuid, public.item_status, text) to authenticated;
