-- =============================================================================
-- Function, trigger, view & RPC
-- =============================================================================

-- ---------- Normalisasi no. HP → 62xxxxxxxxxx ----------
create function private.normalize_phone(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when d like '62%' then d
    when d like '0%'  then '62' || substr(d, 2)
    when d like '8%'  then '62' || d
    else d
  end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) s
$$;

create function private.customers_normalize_phone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.phone := private.normalize_phone(new.phone);
  return new;
end;
$$;

create trigger customers_normalize_phone
  before insert or update of phone on public.customers
  for each row execute function private.customers_normalize_phone();

-- ---------- Profil otomatis saat user dibuat ----------
-- Owner membuat user (kasir/teknisi) via Admin API dengan
--   app_metadata = { "store_id": "<uuid>", "role": "cashier" }
-- app_metadata hanya bisa diisi service_role, jadi user tidak bisa memilih role sendiri.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_app_meta_data ? 'store_id' and new.raw_app_meta_data ? 'role' then
    insert into public.profiles (id, store_id, full_name, role)
    values (
      new.id,
      (new.raw_app_meta_data ->> 'store_id')::uuid,
      coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
      (new.raw_app_meta_data ->> 'role')::public.user_role
    );
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

grant usage on schema private to supabase_auth_admin;
grant execute on function private.handle_new_user() to supabase_auth_admin;

-- ---------- Nomor nota: PREFIX-YYMMDD-NNN (urut per toko per hari, zona waktu toko) ----------
create function private.next_order_number(p_store_id uuid, p_at timestamptz)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_day    date;
  v_seq    int;
begin
  select s.order_prefix, (p_at at time zone s.timezone)::date
    into v_prefix, v_day
  from public.stores s
  where s.id = p_store_id;

  if v_prefix is null then
    raise exception 'Toko tidak ditemukan';
  end if;

  insert into public.order_counters as c (store_id, day, last_seq)
  values (p_store_id, v_day, 1)
  on conflict (store_id, day) do update set last_seq = c.last_seq + 1
  returning c.last_seq into v_seq;

  return v_prefix || '-' || to_char(v_day, 'YYMMDD') || '-' || lpad(v_seq::text, 3, '0');
end;
$$;
grant execute on function private.next_order_number(uuid, timestamptz) to authenticated;

-- ---------- Audit trail status item ----------
create function private.log_item_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.status_logs (store_id, order_item_id, from_status, to_status, changed_by, note)
    values (
      new.store_id,
      new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      (select auth.uid()),
      nullif(current_setting('app.status_note', true), '')
    );
  end if;
  return new;
end;
$$;

create trigger order_items_log_status
  after insert or update of status on public.order_items
  for each row execute function private.log_item_status();

-- ---------- RPC: buat order lengkap dalam 1 transaksi ----------
-- p_items  : [{ "item_type": "Sneakers", "brand": "Nike", "color": "Putih", "size": "42",
--               "initial_condition": "...", "condition_agreed": true,
--               "services": [{ "service_id": "<uuid>", "qty": 1 }] }]
-- p_payment: { "type": "dp", "method": "qris", "amount": 50000, "notes": "..." }  (opsional)
create function public.create_order(
  p_customer_id uuid,
  p_items       jsonb,
  p_is_express  boolean default false,
  p_discount    numeric default 0,
  p_notes       text default null,
  p_payment     jsonb default null
)
returns public.orders
language plpgsql
security invoker   -- semua insert tetap melewati RLS
set search_path = ''
as $$
declare
  v_store_id  uuid := private.current_store_id();
  v_store     public.stores;
  v_order     public.orders;
  v_item      jsonb;
  v_idx       bigint;
  v_item_id   uuid;
  v_svc_req   jsonb;
  v_svc       public.services;
  v_days      int;
  v_max_days  int := 0;
  v_subtotal  numeric;
begin
  if v_store_id is null or not private.has_role('owner', 'cashier') then
    raise exception 'Tidak punya akses membuat order' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order minimal berisi 1 barang' using errcode = '22023';
  end if;

  select * into v_store from public.stores where id = v_store_id;

  insert into public.orders (store_id, order_number, customer_id, is_express, discount, notes)
  values (
    v_store_id,
    private.next_order_number(v_store_id, now()),
    p_customer_id,
    coalesce(p_is_express, false),
    coalesce(p_discount, 0),
    p_notes
  )
  returning * into v_order;

  for v_item, v_idx in select e, i from jsonb_array_elements(p_items) with ordinality as t(e, i) loop
    if jsonb_typeof(v_item -> 'services') is distinct from 'array'
       or jsonb_array_length(v_item -> 'services') = 0 then
      raise exception 'Barang ke-% belum punya layanan', v_idx using errcode = '22023';
    end if;

    insert into public.order_items (
      store_id, order_id, tag_code, item_type, brand, color, size, initial_condition, condition_agreed
    ) values (
      v_store_id,
      v_order.id,
      v_order.order_number || '-' || case when v_idx <= 26 then chr(64 + v_idx::int) else v_idx::text end,
      v_item ->> 'item_type',
      nullif(v_item ->> 'brand', ''),
      nullif(v_item ->> 'color', ''),
      nullif(v_item ->> 'size', ''),
      nullif(v_item ->> 'initial_condition', ''),
      coalesce((v_item ->> 'condition_agreed')::boolean, false)
    )
    returning id into v_item_id;

    for v_svc_req in select jsonb_array_elements(v_item -> 'services') loop
      select * into v_svc
      from public.services
      where id = (v_svc_req ->> 'service_id')::uuid
        and store_id = v_store_id
        and is_active;

      if not found then
        raise exception 'Layanan % tidak ditemukan atau nonaktif', v_svc_req ->> 'service_id'
          using errcode = '22023';
      end if;

      v_days := case when v_order.is_express then ceil(v_svc.estimated_days / 2.0)::int
                     else v_svc.estimated_days end;
      v_max_days := greatest(v_max_days, v_days);

      insert into public.order_item_services (
        store_id, order_item_id, service_id, service_name, unit_price, qty, surcharge_rate, estimated_days
      ) values (
        v_store_id,
        v_item_id,
        v_svc.id,
        v_svc.name,
        v_svc.price,
        coalesce((v_svc_req ->> 'qty')::int, 1),
        case when v_order.is_express then v_store.express_surcharge else 0 end,
        v_days
      );
    end loop;
  end loop;

  select coalesce(sum(ois.line_total), 0) into v_subtotal
  from public.order_item_services ois
  join public.order_items oi on oi.id = ois.order_item_id
  where oi.order_id = v_order.id;

  if v_order.discount > v_subtotal then
    raise exception 'Diskon (%) melebihi subtotal (%)', v_order.discount, v_subtotal using errcode = '22023';
  end if;

  update public.orders
     set estimated_done_on = (received_at at time zone v_store.timezone)::date + v_max_days
   where id = v_order.id
  returning * into v_order;

  if p_payment is not null then
    insert into public.payments (store_id, order_id, type, method, amount, notes)
    values (
      v_store_id,
      v_order.id,
      coalesce(p_payment ->> 'type', 'dp')::public.payment_type,
      (p_payment ->> 'method')::public.payment_method,
      (p_payment ->> 'amount')::numeric,
      nullif(p_payment ->> 'notes', '')
    );
  end if;

  return v_order;
end;
$$;

-- ---------- RPC: ubah status item (dipakai semua role, termasuk teknisi) ----------
create function public.set_item_status(
  p_item_id uuid,
  p_status  public.item_status,
  p_note    text default null
)
returns public.order_items
language plpgsql
security definer   -- teknisi tidak punya izin UPDATE tabel; akses dicek manual di sini
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_role     public.user_role := private.current_user_role();
  v_item     public.order_items;
begin
  if v_store_id is null then
    raise exception 'Tidak punya akses' using errcode = '42501';
  end if;
  if v_role = 'technician' and p_status in ('picked_up', 'cancelled') then
    raise exception 'Teknisi tidak bisa mengubah status ke %', p_status using errcode = '42501';
  end if;

  perform set_config('app.status_note', coalesce(p_note, ''), true);

  update public.order_items
     set status       = p_status,
         done_at      = case when p_status = 'done' then now() else done_at end,
         picked_up_at = case when p_status = 'picked_up' then now() else picked_up_at end,
         assigned_to  = case when v_role = 'technician' and assigned_to is null
                             then (select auth.uid()) else assigned_to end
   where id = p_item_id
     and store_id = v_store_id
  returning * into v_item;

  if not found then
    raise exception 'Item tidak ditemukan' using errcode = 'P0002';
  end if;

  return v_item;
end;
$$;

-- ---------- View ringkasan nota (mengikuti RLS user yang memanggil) ----------
create view public.order_summaries
with (security_invoker = true)
as
select
  o.id,
  o.store_id,
  o.order_number,
  o.customer_id,
  c.name  as customer_name,
  c.phone as customer_phone,
  o.received_at,
  o.estimated_done_on,
  o.is_express,
  o.public_token,
  o.cancelled_at,
  t.subtotal,
  o.discount,
  t.subtotal - o.discount                  as total,
  case when p.visible then p.paid end                        as paid,
  case when p.visible then t.subtotal - o.discount - p.paid end as balance,
  i.items_total,
  i.items_finished,
  i.items_picked_up,
  case
    when o.cancelled_at is not null                         then 'cancelled'
    when i.items_total = 0                                  then 'empty'
    when i.items_picked_up = i.items_total                  then 'picked_up'
    when i.items_finished = i.items_total                   then 'ready'
    else 'in_progress'
  end as order_status,
  case
    when not p.visible                                                        then null
    when t.subtotal - o.discount > 0 and t.subtotal - o.discount - p.paid <= 0 then 'paid'
    when p.paid > 0                                                           then 'partial'
    else 'unpaid'
  end as payment_status
from public.orders o
join public.customers c on c.id = o.customer_id
cross join lateral (
  select coalesce(sum(ois.line_total), 0)::numeric(12,0) as subtotal
  from public.order_items oi
  join public.order_item_services ois on ois.order_item_id = oi.id
  where oi.order_id = o.id and oi.status <> 'cancelled'
) t
cross join lateral (
  select coalesce(sum(case when pay.type = 'refund' then -pay.amount else pay.amount end), 0)::numeric(12,0) as paid,
         private.has_role('owner', 'cashier') as visible
  from public.payments pay
  where pay.order_id = o.id
) p
cross join lateral (
  select
    count(*)::int                                                        as items_total,
    count(*) filter (where oi.status in ('done', 'picked_up', 'cancelled'))::int as items_finished,
    count(*) filter (where oi.status in ('picked_up', 'cancelled'))::int        as items_picked_up
  from public.order_items oi
  where oi.order_id = o.id
) i;

comment on view public.order_summaries is
  'Ringkasan nota: total, dibayar, sisa, status. paid/balance/payment_status = null untuk teknisi.';

-- ---------- RPC publik: status pesanan untuk pelanggan (tanpa login) ----------
-- Tidak mengembalikan no. HP / alamat pelanggan.
create function public.get_public_status(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'store_name',        s.name,
    'store_phone',       s.phone,
    'order_number',      o.order_number,
    'received_at',       o.received_at,
    'estimated_done_on', o.estimated_done_on,
    'is_cancelled',      o.cancelled_at is not null,
    'total',             tot.total,
    'paid',              pay.paid,
    'balance',           tot.total - pay.paid,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'tag_code',  oi.tag_code,
               'item_type', oi.item_type,
               'brand',     oi.brand,
               'status',    oi.status,
               'services',  (select coalesce(jsonb_agg(ois.service_name order by ois.created_at), '[]'::jsonb)
                             from public.order_item_services ois
                             where ois.order_item_id = oi.id)
             ) order by oi.tag_code)
      from public.order_items oi
      where oi.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  join public.stores s on s.id = o.store_id
  cross join lateral (
    select (coalesce(sum(ois.line_total), 0) - o.discount)::numeric(12,0) as total
    from public.order_items oi
    join public.order_item_services ois on ois.order_item_id = oi.id
    where oi.order_id = o.id and oi.status <> 'cancelled'
  ) tot
  cross join lateral (
    select coalesce(sum(case when p.type = 'refund' then -p.amount else p.amount end), 0)::numeric(12,0) as paid
    from public.payments p
    where p.order_id = o.id
  ) pay
  where length(p_token) >= 16
    and o.public_token = p_token
$$;

-- ---------- Hak eksekusi RPC ----------
revoke execute on function public.create_order(uuid, jsonb, boolean, numeric, text, jsonb) from public, anon;
revoke execute on function public.set_item_status(uuid, public.item_status, text) from public, anon;
revoke execute on function public.get_public_status(text) from public;
grant execute on function public.create_order(uuid, jsonb, boolean, numeric, text, jsonb) to authenticated;
grant execute on function public.set_item_status(uuid, public.item_status, text) to authenticated;
grant execute on function public.get_public_status(text) to anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- ---------- Realtime: antrean live ----------
alter publication supabase_realtime add table public.order_items;
