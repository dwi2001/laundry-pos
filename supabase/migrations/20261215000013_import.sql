-- =============================================================================
-- Import data dari spreadsheet lama (CSV), khusus owner.
-- Frontend mem-parsing & memvalidasi CSV lalu mengirim JSON yang sudah rapi; di sini divalidasi ulang.
-- Tiap RPC atomik: satu baris gagal → seluruh import dibatalkan dengan pesan yang menyebut barisnya.
-- =============================================================================

-- ---------- Pelanggan: no. WA yang sudah ada dilewati (tidak ditimpa) ----------
-- p_rows: [{ "name", "phone", "address", "notes" }]
create function public.import_customers(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_row      jsonb;
  v_idx      bigint;
  v_phone    text;
  v_inserted int := 0;
  v_skipped  int := 0;
begin
  perform private.require_role('owner');
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Tidak ada data pelanggan untuk diimport.' using errcode = '22023';
  end if;

  for v_row, v_idx in select e, i from jsonb_array_elements(p_rows) with ordinality as t(e, i) loop
    v_phone := private.normalize_phone(v_row ->> 'phone');
    if length(trim(coalesce(v_row ->> 'name', ''))) = 0 then
      raise exception 'Baris %: nama pelanggan wajib diisi.', v_idx using errcode = '22023';
    end if;
    if v_phone !~ '^62[0-9]{7,13}$' then
      raise exception 'Baris %: no. WA "%" tidak valid.', v_idx, v_row ->> 'phone' using errcode = '22023';
    end if;

    insert into public.customers (store_id, name, phone, address, notes)
    values (v_store_id, trim(v_row ->> 'name'), v_phone,
            nullif(trim(v_row ->> 'address'), ''), nullif(trim(v_row ->> 'notes'), ''))
    on conflict (store_id, phone) do nothing;
    if found then v_inserted := v_inserted + 1; else v_skipped := v_skipped + 1; end if;
  end loop;

  return jsonb_build_object(
    'message', format('%s pelanggan diimport', v_inserted)
               || case when v_skipped > 0 then format(', %s dilewati karena no. WA sudah terdaftar.', v_skipped) else '.' end,
    'data', jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped)
  );
end;
$$;

-- ---------- Layanan: kode yang sudah ada diperbarui ----------
-- p_rows: [{ "code", "name", "category": shoe|bag|other, "price", "estimated_days", "is_active", "description" }]
create function public.import_services(p_rows jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_row      jsonb;
  v_idx      bigint;
  v_code     text;
  v_category public.service_category;
  v_inserted int := 0;
  v_updated  int := 0;
  v_next     int;
begin
  perform private.require_role('owner');
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'Tidak ada data layanan untuk diimport.' using errcode = '22023';
  end if;
  select coalesce(max(sort_order), 0) into v_next from public.services where store_id = v_store_id;

  for v_row, v_idx in select e, i from jsonb_array_elements(p_rows) with ordinality as t(e, i) loop
    v_code := upper(trim(coalesce(v_row ->> 'code', '')));
    if v_code !~ '^[A-Z0-9-]{1,10}$' then
      raise exception 'Baris %: kode layanan "%" tidak valid (huruf/angka, maks. 10).', v_idx, v_row ->> 'code' using errcode = '22023';
    end if;
    if length(trim(coalesce(v_row ->> 'name', ''))) = 0 then
      raise exception 'Baris % (%): nama layanan wajib diisi.', v_idx, v_code using errcode = '22023';
    end if;
    begin
      v_category := (v_row ->> 'category')::public.service_category;
    exception when invalid_text_representation then
      v_category := null;
    end;
    if v_category is null then
      raise exception 'Baris % (%): kategori harus Sepatu, Tas, atau Lainnya.', v_idx, v_code using errcode = '22023';
    end if;
    if coalesce((v_row ->> 'price')::numeric, -1) < 0 then
      raise exception 'Baris % (%): harga tidak valid.', v_idx, v_code using errcode = '22023';
    end if;
    if coalesce((v_row ->> 'estimated_days')::int, -1) < 0 then
      raise exception 'Baris % (%): estimasi hari tidak valid.', v_idx, v_code using errcode = '22023';
    end if;

    update public.services
       set name = trim(v_row ->> 'name'), category = v_category, price = round((v_row ->> 'price')::numeric),
           estimated_days = (v_row ->> 'estimated_days')::int,
           is_active = coalesce((v_row ->> 'is_active')::boolean, true),
           description = nullif(trim(v_row ->> 'description'), '')
     where store_id = v_store_id and code = v_code;
    if found then
      v_updated := v_updated + 1;
    else
      v_next := v_next + 1;
      insert into public.services (store_id, code, name, category, price, estimated_days, is_active, description, sort_order)
      values (v_store_id, v_code, trim(v_row ->> 'name'), v_category, round((v_row ->> 'price')::numeric),
              (v_row ->> 'estimated_days')::int, coalesce((v_row ->> 'is_active')::boolean, true),
              nullif(trim(v_row ->> 'description'), ''), v_next);
      v_inserted := v_inserted + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'message', format('%s layanan baru, %s layanan diperbarui.', v_inserted, v_updated),
    'data', jsonb_build_object('inserted', v_inserted, 'updated', v_updated)
  );
end;
$$;

-- ---------- Order aktif ----------
-- p_orders: [{
--   "order_number": "LS-261208-001", "received_on": "2026-12-08",
--   "customer": { "name", "phone" }, "discount": 0, "paid": 50000, "notes": "...",
--   "items": [{ "tag_code": "LS-261208-001-A", "item_type", "brand", "color", "size", "initial_condition",
--               "status": queued|in_progress|qc|done|picked_up|complaint|cancelled,
--               "estimated_done_on": "2026-12-11"|null, "done_on": null, "picked_up_on": null,
--               "services": [{ "code": "S02", "price": 55000|null, "express": false }] }]
-- }]
-- Nota yang nomornya sudah ada dilewati (import aman diulang). Pelanggan dicari lewat no. WA, dibuat bila belum ada.
-- Uang yang sudah dibayar dicatat sebagai 1 pembayaran Tunai bertanggal Tgl Masuk.
create function public.import_orders(p_orders jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store_id    uuid := private.current_store_id();
  v_store       public.stores;
  v_o           jsonb;
  v_it          jsonb;
  v_sv          jsonb;
  v_number      text;
  v_tag         text;
  v_idx         bigint;
  v_phone       text;
  v_customer_id uuid;
  v_received    date;
  v_order_id    uuid;
  v_item_id     uuid;
  v_status      public.item_status;
  v_svc         public.services;
  v_express     boolean;
  v_days        int;
  v_max_days    int;
  v_order_exp   boolean;
  v_total       numeric;
  v_paid        numeric;
  v_inserted    int := 0;
  v_skipped     int := 0;
  v_items       int := 0;
  v_new_cust    int := 0;
begin
  perform private.require_role('owner');
  if p_orders is null or jsonb_typeof(p_orders) <> 'array' or jsonb_array_length(p_orders) = 0 then
    raise exception 'Tidak ada order untuk diimport.' using errcode = '22023';
  end if;
  select * into v_store from public.stores where id = v_store_id;
  perform set_config('app.status_note', 'Impor dari spreadsheet', true);

  for v_o in select jsonb_array_elements(p_orders) loop
    v_number := upper(trim(coalesce(v_o ->> 'order_number', '')));
    if v_number !~ '^[A-Z0-9-]{3,30}$' then
      raise exception 'No. nota "%" tidak valid.', v_o ->> 'order_number' using errcode = '22023';
    end if;
    if exists (select 1 from public.orders where store_id = v_store_id and order_number = v_number) then
      v_skipped := v_skipped + 1;
      continue;
    end if;
    begin
      v_received := (v_o ->> 'received_on')::date;
    exception when others then
      v_received := null;
    end;
    if v_received is null then
      raise exception 'Nota %: tanggal masuk tidak valid.', v_number using errcode = '22023';
    end if;
    if jsonb_typeof(v_o -> 'items') is distinct from 'array' or jsonb_array_length(v_o -> 'items') = 0 then
      raise exception 'Nota %: tidak punya barang di sheet Item.', v_number using errcode = '22023';
    end if;

    -- Pelanggan
    v_phone := private.normalize_phone(v_o -> 'customer' ->> 'phone');
    if v_phone !~ '^62[0-9]{7,13}$' then
      raise exception 'Nota %: no. WA pelanggan "%" tidak valid.', v_number, v_o -> 'customer' ->> 'phone' using errcode = '22023';
    end if;
    select id into v_customer_id from public.customers where store_id = v_store_id and phone = v_phone;
    if v_customer_id is null then
      if length(trim(coalesce(v_o -> 'customer' ->> 'name', ''))) = 0 then
        raise exception 'Nota %: nama pelanggan kosong.', v_number using errcode = '22023';
      end if;
      insert into public.customers (store_id, name, phone)
      values (v_store_id, trim(v_o -> 'customer' ->> 'name'), v_phone)
      returning id into v_customer_id;
      v_new_cust := v_new_cust + 1;
    end if;

    v_order_exp := exists (
      select 1 from jsonb_array_elements(v_o -> 'items') i, jsonb_array_elements(i -> 'services') s
      where coalesce((s ->> 'express')::boolean, false));

    insert into public.orders (store_id, order_number, customer_id, received_at, is_express, discount, notes, created_by)
    values (v_store_id, v_number, v_customer_id,
            (v_received + time '09:00') at time zone v_store.timezone,
            v_order_exp, round(greatest(coalesce((v_o ->> 'discount')::numeric, 0), 0)),
            nullif(trim(v_o ->> 'notes'), ''), (select auth.uid()))
    returning id into v_order_id;

    v_max_days := 0;
    for v_it, v_idx in select e, i from jsonb_array_elements(v_o -> 'items') with ordinality as t(e, i) loop
      v_tag := upper(trim(coalesce(v_it ->> 'tag_code', '')));
      if v_tag = '' then
        v_tag := v_number || '-' || case when v_idx <= 26 then chr(64 + v_idx::int) else v_idx::text end;
      end if;
      if length(trim(coalesce(v_it ->> 'item_type', ''))) = 0 then
        raise exception 'Barang %: jenis barang wajib diisi.', v_tag using errcode = '22023';
      end if;
      begin
        v_status := coalesce(v_it ->> 'status', 'queued')::public.item_status;
      exception when invalid_text_representation then
        raise exception 'Barang %: status "%" tidak dikenal.', v_tag, v_it ->> 'status' using errcode = '22023';
      end;
      if jsonb_typeof(v_it -> 'services') is distinct from 'array' or jsonb_array_length(v_it -> 'services') = 0 then
        raise exception 'Barang %: belum punya layanan.', v_tag using errcode = '22023';
      end if;

      begin
        insert into public.order_items (
          store_id, order_id, tag_code, item_type, brand, color, size, initial_condition, condition_agreed,
          status, done_at, picked_up_at
        ) values (
          v_store_id, v_order_id, v_tag, trim(v_it ->> 'item_type'),
          nullif(trim(v_it ->> 'brand'), ''), nullif(trim(v_it ->> 'color'), ''), nullif(trim(v_it ->> 'size'), ''),
          nullif(trim(v_it ->> 'initial_condition'), ''), true, v_status,
          case when v_status in ('done', 'picked_up') then
            (coalesce((v_it ->> 'done_on')::date, v_received) + time '17:00') at time zone v_store.timezone end,
          case when v_status = 'picked_up' then
            (coalesce((v_it ->> 'picked_up_on')::date, (v_it ->> 'done_on')::date, v_received) + time '17:00') at time zone v_store.timezone end
        )
        returning id into v_item_id;
      exception when unique_violation then
        raise exception 'Tag barang % sudah dipakai.', v_tag using errcode = '23505';
      end;
      v_items := v_items + 1;

      for v_sv in select jsonb_array_elements(v_it -> 'services') loop
        select * into v_svc from public.services
         where store_id = v_store_id and code = upper(trim(coalesce(v_sv ->> 'code', '')));
        if not found then
          raise exception 'Barang %: kode layanan "%" tidak ada. Import layanan dulu.', v_tag, v_sv ->> 'code' using errcode = '22023';
        end if;
        v_express := coalesce((v_sv ->> 'express')::boolean, false);
        v_days := case when v_express then ceil(v_svc.estimated_days / 2.0)::int else v_svc.estimated_days end;
        v_max_days := greatest(v_max_days, v_days);
        insert into public.order_item_services (
          store_id, order_item_id, service_id, service_name, unit_price, qty, surcharge_rate, estimated_days
        ) values (
          v_store_id, v_item_id, v_svc.id, v_svc.name,
          round(coalesce((v_sv ->> 'price')::numeric, v_svc.price)), 1,
          case when v_express then v_store.express_surcharge else 0 end, v_days
        );
      end loop;
    end loop;

    -- Estimasi: ambil dari spreadsheet bila ada, selain itu dihitung dari layanan.
    update public.orders
       set estimated_done_on = coalesce(
             (select max((i ->> 'estimated_done_on')::date) from jsonb_array_elements(v_o -> 'items') i),
             v_received + v_max_days)
     where id = v_order_id;

    select s.total into v_total from public.order_summaries s where s.id = v_order_id;
    if v_total < 0 then  -- total = subtotal − diskon
      raise exception 'Nota %: diskon melebihi subtotal.', v_number using errcode = '22023';
    end if;
    v_paid := round(coalesce((v_o ->> 'paid')::numeric, 0));
    if v_paid > v_total then
      raise exception 'Nota %: sudah dibayar (%) melebihi total (%).', v_number, private.rupiah(v_paid), private.rupiah(v_total)
        using errcode = '22023';
    end if;
    if v_paid > 0 then
      insert into public.payments (store_id, order_id, type, method, amount, paid_at, received_by, notes)
      values (v_store_id, v_order_id, (case when v_paid >= v_total then 'settlement' else 'dp' end)::public.payment_type, 'cash', v_paid,
              (v_received + time '09:00') at time zone v_store.timezone, (select auth.uid()), 'Impor dari spreadsheet');
    end if;

    -- Jaga agar nomor nota baru tidak bentrok dengan nomor hasil impor (PREFIX-YYMMDD-NNN).
    if v_number ~ ('^' || v_store.order_prefix || '-[0-9]{6}-[0-9]+$') then
      begin
        insert into public.order_counters as c (store_id, day, last_seq)
        values (v_store_id, to_date(split_part(v_number, '-', 2), 'YYMMDD'), split_part(v_number, '-', 3)::int)
        on conflict (store_id, day) do update set last_seq = greatest(c.last_seq, excluded.last_seq);
      exception when others then
        null; -- bagian tanggal tidak valid: abaikan, nomor tetap unik karena constraint
      end;
    end if;

    v_inserted := v_inserted + 1;
  end loop;

  return jsonb_build_object(
    'message', format('%s nota (%s barang) diimport', v_inserted, v_items)
               || case when v_new_cust > 0 then format(', %s pelanggan baru', v_new_cust) else '' end
               || case when v_skipped > 0 then format(', %s nota dilewati karena sudah ada.', v_skipped) else '.' end,
    'data', jsonb_build_object('inserted', v_inserted, 'items', v_items, 'skipped', v_skipped, 'customers_created', v_new_cust)
  );
end;
$$;

revoke all on function public.import_customers(jsonb), public.import_services(jsonb), public.import_orders(jsonb) from public, anon;
grant execute on function public.import_customers(jsonb), public.import_services(jsonb), public.import_orders(jsonb) to authenticated;
