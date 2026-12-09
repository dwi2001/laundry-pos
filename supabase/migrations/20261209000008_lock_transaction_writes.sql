-- =============================================================================
-- Kunci data transaksi: semua penulisan WAJIB lewat RPC.
--   - create_order & add_payment jadi SECURITY DEFINER (pemiliknya melewati RLS,
--     jadi setiap query di dalamnya memfilter store_id secara eksplisit).
--   - Izin INSERT/UPDATE/DELETE langsung ke orders, order_items, order_item_services,
--     payments dicabut. Akibatnya:
--       * aturan di RPC tidak bisa dilewati (mis. kasir insert refund sendiri,
--         tandai Diambil padahal belum lunas, ubah harga/diskon setelah nota jadi);
--       * pembayaran tidak bisa diedit/dihapus — salah catat dikoreksi lewat refund;
--       * order tidak bisa dihapus (yang ikut menghapus riwayat status).
-- =============================================================================

-- ---------- create_order ----------
create or replace function public.create_order(
  p_customer_id uuid,
  p_items       jsonb,
  p_is_express  boolean default false,
  p_discount    numeric default 0,
  p_notes       text default null,
  p_payment     jsonb default null
)
returns jsonb
language plpgsql
security definer   -- user tidak punya izin tulis langsung; akses & toko dicek manual di sini
set search_path = ''
as $$
declare
  v_store_id  uuid := private.current_store_id();
  v_store     public.stores;
  v_order     public.orders;
  v_item      jsonb;
  v_idx       bigint;
  v_label     text;
  v_item_id   uuid;
  v_svc_req   jsonb;
  v_svc       public.services;
  v_days      int;
  v_max_days  int := 0;
  v_subtotal  numeric;
  v_total     numeric;
  v_pay_amt   numeric;
  v_pay_type  public.payment_type;
  v_pay_meth  public.payment_method;
  v_summary   jsonb;
begin
  perform private.require_role('owner', 'cashier');

  if p_customer_id is null or not exists (select 1 from public.customers where id = p_customer_id and store_id = v_store_id) then
    raise exception 'Pelanggan tidak ditemukan. Pilih ulang pelanggan.' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order minimal berisi 1 barang.' using errcode = '22023';
  end if;
  if coalesce(p_discount, 0) < 0 then
    raise exception 'Diskon tidak boleh minus.' using errcode = '22023';
  end if;

  select * into v_store from public.stores where id = v_store_id;

  insert into public.orders (store_id, order_number, customer_id, is_express, discount, notes)
  values (
    v_store_id,
    private.next_order_number(v_store_id, now()),
    p_customer_id,
    coalesce(p_is_express, false),
    round(coalesce(p_discount, 0)),
    nullif(trim(p_notes), '')
  )
  returning * into v_order;

  for v_item, v_idx in select e, i from jsonb_array_elements(p_items) with ordinality as t(e, i) loop
    v_label := case when v_idx <= 26 then chr(64 + v_idx::int) else v_idx::text end;

    if length(trim(coalesce(v_item ->> 'item_type', ''))) = 0 then
      raise exception 'Jenis barang % wajib diisi.', v_label using errcode = '22023';
    end if;
    if jsonb_typeof(v_item -> 'services') is distinct from 'array'
       or jsonb_array_length(v_item -> 'services') = 0 then
      raise exception 'Barang % belum punya layanan.', v_label using errcode = '22023';
    end if;
    if not coalesce((v_item ->> 'condition_agreed')::boolean, false) then
      raise exception 'Kondisi awal barang % belum disetujui pelanggan.', v_label using errcode = '22023';
    end if;

    insert into public.order_items (
      store_id, order_id, tag_code, item_type, brand, color, size, initial_condition, condition_agreed
    ) values (
      v_store_id,
      v_order.id,
      v_order.order_number || '-' || v_label,
      trim(v_item ->> 'item_type'),
      nullif(trim(v_item ->> 'brand'), ''),
      nullif(trim(v_item ->> 'color'), ''),
      nullif(trim(v_item ->> 'size'), ''),
      nullif(trim(v_item ->> 'initial_condition'), ''),
      coalesce((v_item ->> 'condition_agreed')::boolean, false)
    )
    returning id into v_item_id;

    for v_svc_req in select jsonb_array_elements(v_item -> 'services') loop
      select * into v_svc
      from public.services
      where id = (v_svc_req ->> 'service_id')::uuid
        and store_id = v_store_id;

      if not found then
        raise exception 'Layanan di barang % tidak ditemukan. Muat ulang halaman lalu pilih lagi.', v_label
          using errcode = '22023';
      end if;
      if not v_svc.is_active then
        raise exception 'Layanan "%" sudah nonaktif. Muat ulang halaman lalu pilih layanan lain.', v_svc.name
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
        greatest(coalesce((v_svc_req ->> 'qty')::int, 1), 1),
        case when v_order.is_express then v_store.express_surcharge else 0 end,
        v_days
      );
    end loop;
  end loop;

  select coalesce(sum(ois.line_total), 0) into v_subtotal
  from public.order_item_services ois
  join public.order_items oi on oi.id = ois.order_item_id
  where oi.order_id = v_order.id and oi.store_id = v_store_id;

  if v_order.discount > v_subtotal then
    raise exception 'Diskon (%) melebihi subtotal (%).', private.rupiah(v_order.discount), private.rupiah(v_subtotal)
      using errcode = '22023';
  end if;
  v_total := v_subtotal - v_order.discount;

  update public.orders
     set estimated_done_on = (received_at at time zone v_store.timezone)::date + v_max_days
   where id = v_order.id and store_id = v_store_id
  returning * into v_order;

  if p_payment is not null then
    v_pay_amt := round(coalesce((p_payment ->> 'amount')::numeric, 0));
    if v_pay_amt <= 0 then
      raise exception 'Nominal pembayaran harus lebih dari 0.' using errcode = '22023';
    end if;
    if v_pay_amt > v_total then
      raise exception 'Pembayaran (%) melebihi total (%).', private.rupiah(v_pay_amt), private.rupiah(v_total)
        using errcode = '22023';
    end if;
    begin
      v_pay_meth := (p_payment ->> 'method')::public.payment_method;
    exception when invalid_text_representation then
      v_pay_meth := null;
    end;
    if v_pay_meth is null then
      raise exception 'Metode pembayaran wajib dipilih (Tunai, Transfer, atau QRIS).' using errcode = '22023';
    end if;
    -- Tipe ditentukan backend: bayar penuh = pelunasan, sebagian = DP.
    v_pay_type := case when v_pay_amt >= v_total then 'settlement' else 'dp' end;

    insert into public.payments (store_id, order_id, type, method, amount, notes)
    values (v_store_id, v_order.id, v_pay_type, v_pay_meth, v_pay_amt, nullif(trim(p_payment ->> 'notes'), ''));
  end if;

  select to_jsonb(s) into v_summary from public.order_summaries s where s.id = v_order.id and s.store_id = v_store_id;

  return jsonb_build_object(
    'message', format('Order %s berhasil disimpan.', v_order.order_number),
    'data', v_summary
  );
end;
$$;

-- ---------- add_payment ----------
create or replace function public.add_payment(
  p_order_id  uuid,
  p_amount    numeric,
  p_method    public.payment_method,
  p_is_refund boolean default false,
  p_notes     text default null
)
returns jsonb
language plpgsql
security definer   -- user tidak punya izin tulis langsung; akses & toko dicek manual di sini
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_amount  numeric := round(coalesce(p_amount, 0));
  v_sum     public.order_summaries;
  v_type    public.payment_type;
  v_message text;
begin
  perform private.require_role('owner', 'cashier');

  -- Kunci baris order agar 2 kasir yang mencatat bersamaan tidak membuat bayar lebih.
  perform 1 from public.orders where id = p_order_id and store_id = v_store_id for update;
  select * into v_sum from public.order_summaries where id = p_order_id and store_id = v_store_id;
  if not found then
    raise exception 'Order tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_sum.cancelled_at is not null then
    raise exception 'Order % sudah dibatalkan.', v_sum.order_number using errcode = '22023';
  end if;
  if v_amount <= 0 then
    raise exception 'Nominal harus lebih dari 0.' using errcode = '22023';
  end if;
  if p_method is null then
    raise exception 'Metode pembayaran wajib dipilih (Tunai, Transfer, atau QRIS).' using errcode = '22023';
  end if;

  if coalesce(p_is_refund, false) then
    if not private.has_role('owner') then
      raise exception 'Refund hanya bisa dilakukan owner.' using errcode = '42501';
    end if;
    if length(trim(coalesce(p_notes, ''))) = 0 then
      raise exception 'Alasan refund wajib diisi.' using errcode = '22023';
    end if;
    if v_amount > v_sum.paid then
      raise exception 'Refund (%) melebihi jumlah yang sudah dibayar (%).',
        private.rupiah(v_amount), private.rupiah(v_sum.paid) using errcode = '22023';
    end if;
    v_type := 'refund';
    v_message := format('Refund %s untuk order %s berhasil dicatat.', private.rupiah(v_amount), v_sum.order_number);
  else
    if v_sum.balance <= 0 then
      raise exception 'Order % sudah lunas.', v_sum.order_number using errcode = '22023';
    end if;
    if v_amount > v_sum.balance then
      raise exception 'Pembayaran (%) melebihi sisa tagihan (%).',
        private.rupiah(v_amount), private.rupiah(v_sum.balance) using errcode = '22023';
    end if;
    if v_amount = v_sum.balance then
      v_type := 'settlement';
      v_message := format('Pelunasan %s berhasil dicatat. Order %s sudah lunas.', private.rupiah(v_amount), v_sum.order_number);
    else
      v_type := 'dp';
      v_message := format('Pembayaran %s berhasil dicatat. Sisa tagihan %s.',
        private.rupiah(v_amount), private.rupiah(v_sum.balance - v_amount));
    end if;
  end if;

  insert into public.payments (store_id, order_id, type, method, amount, notes)
  values (v_store_id, p_order_id, v_type, p_method, v_amount, nullif(trim(p_notes), ''));

  return jsonb_build_object(
    'message', v_message,
    'data', (select to_jsonb(s) from public.order_summaries s where s.id = p_order_id and s.store_id = v_store_id)
  );
end;
$$;

-- ---------- Cabut izin tulis langsung ----------
revoke insert, update, delete on public.orders, public.order_items, public.order_item_services, public.payments
  from authenticated, anon;

-- Policy tulis tidak terpakai lagi (tanpa izin tabel, policy ini tidak pernah dievaluasi).
drop policy orders_insert on public.orders;
drop policy orders_update on public.orders;
drop policy orders_delete on public.orders;
drop policy order_items_insert on public.order_items;
drop policy order_items_update on public.order_items;
drop policy order_items_delete on public.order_items;
drop policy payments_insert on public.payments;
drop policy payments_update on public.payments;
drop policy payments_delete on public.payments;
drop policy ois_insert on public.order_item_services;
drop policy ois_update on public.order_item_services;
drop policy ois_delete on public.order_item_services;
