-- =============================================================================
-- Dashboard owner: satu RPC baca yang menghitung semua angka di database.
-- Definisi mengikuti sheet "Dashboard" di template spreadsheet, supaya angka
-- bisa dicocokkan saat uji coba paralel:
--   TERLAMBAT      : status Antre/Dikerjakan/QC/Komplain dan hari ini > estimasi selesai
--   BELUM DIAMBIL  : status Selesai dan (hari ini − tgl selesai) > stores.pickup_reminder_days
--   Nilai order    : total nota (setelah diskon) yang masuk di periode, nota batal tidak dihitung
--   Uang masuk     : DP + pelunasan di periode;  Refund dipisah
--   Laba kas       : uang masuk − refund − pengeluaran
--   Piutang        : total sisa tagihan semua nota aktif (tidak tergantung periode)
-- "Hari ini" dan batas periode memakai zona waktu toko (stores.timezone).
-- security invoker: tetap kena RLS; dibatasi owner lewat require_role.
-- =============================================================================

create function public.get_dashboard(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_store   public.stores;
  v_today   date;
  v_start   timestamptz;
  v_end     timestamptz;
  v_result  jsonb;
begin
  perform private.require_role('owner');

  if p_from is null or p_to is null or p_from > p_to then
    raise exception 'Periode tidak valid.' using errcode = '22023';
  end if;
  if p_to - p_from > 366 then
    raise exception 'Periode maksimal 1 tahun.' using errcode = '22023';
  end if;

  select * into v_store from public.stores where id = private.current_store_id();
  v_today := (now() at time zone v_store.timezone)::date;
  v_start := p_from::timestamp at time zone v_store.timezone;
  v_end   := (p_to + 1)::timestamp at time zone v_store.timezone;

  with
  active_items as (
    select oi.id, oi.order_id, oi.tag_code, oi.item_type, oi.brand, oi.status, oi.done_at,
           o.order_number, o.estimated_done_on, o.is_express, c.name as customer_name
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.customers c on c.id = o.customer_id
    where o.cancelled_at is null
      and oi.status in ('queued', 'in_progress', 'qc', 'done', 'complaint')
  ),
  overdue as (
    select *, v_today - estimated_done_on as days
    from active_items
    where status <> 'done' and estimated_done_on is not null and v_today > estimated_done_on
  ),
  unclaimed as (
    select *, v_today - (done_at at time zone v_store.timezone)::date as days
    from active_items
    where status = 'done' and done_at is not null
      and v_today - (done_at at time zone v_store.timezone)::date > v_store.pickup_reminder_days
  ),
  period_orders as (
    select * from public.order_summaries
    where received_at >= v_start and received_at < v_end and cancelled_at is null
  ),
  period_payments as (
    select * from public.payments where paid_at >= v_start and paid_at < v_end
  )
  select jsonb_build_object(
    'today', v_today,
    'from', p_from,
    'to', p_to,
    'pickup_reminder_days', v_store.pickup_reminder_days,
    'queue', (
      select jsonb_object_agg(s, (select count(*) from active_items a where a.status::text = s))
      from unnest(array['queued', 'in_progress', 'qc', 'complaint', 'done']) s
    ),
    'overdue_count', (select count(*) from overdue),
    'overdue', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.days desc, x.tag_code)
      from (select order_id, order_number, tag_code, item_type, brand, status, customer_name,
                   is_express, estimated_done_on, days
            from overdue order by days desc, tag_code limit 20) x
    ), '[]'),
    'unclaimed_count', (select count(*) from unclaimed),
    'unclaimed', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.days desc, x.tag_code)
      from (select order_id, order_number, tag_code, item_type, brand, customer_name, done_at, days
            from unclaimed order by days desc, tag_code limit 20) x
    ), '[]'),
    'receivable', (
      select jsonb_build_object('count', count(*), 'amount', coalesce(sum(balance), 0))
      from public.order_summaries
      where cancelled_at is null and balance > 0
    ),
    'finance', (
      select jsonb_build_object(
        'orders',    (select count(*) from period_orders),
        'items',     (select coalesce(sum(items_total), 0) from period_orders),
        'sales',     (select coalesce(sum(total), 0) from period_orders),
        'cash_in',   (select coalesce(sum(amount), 0) from period_payments where type <> 'refund'),
        'refund',    (select coalesce(sum(amount), 0) from period_payments where type = 'refund'),
        'expenses',  (select coalesce(sum(amount), 0) from public.expenses
                      where spent_on between p_from and p_to),
        'by_method', (select jsonb_object_agg(m, (select coalesce(sum(case when p.type = 'refund' then -p.amount else p.amount end), 0)
                                                  from period_payments p where p.method::text = m))
                      from unnest(array['cash', 'transfer', 'qris']) m)
      )
    ),
    'by_service', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.amount desc, x.name)
      from (
        select ois.service_name as name, sum(ois.qty)::int as qty, sum(ois.line_total) as amount
        from public.order_item_services ois
        join public.order_items oi on oi.id = ois.order_item_id
        join public.orders o on o.id = oi.order_id
        where o.received_at >= v_start and o.received_at < v_end
          and o.cancelled_at is null and oi.status <> 'cancelled'
        group by ois.service_name
      ) x
    ), '[]')
  ) into v_result;

  return v_result;
end;
$$;

comment on function public.get_dashboard(date, date) is
  'Angka dashboard owner untuk periode [p_from, p_to] (tanggal lokal toko) + kondisi saat ini.';

revoke execute on function public.get_dashboard(date, date) from public, anon;
grant execute on function public.get_dashboard(date, date) to authenticated;
