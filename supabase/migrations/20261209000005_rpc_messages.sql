-- =============================================================================
-- Penulisan data lewat RPC dengan pesan dari backend.
--   Berhasil → jsonb { "message": "...", "data": { ...baris... } }
--   Gagal    → raise exception dengan message bahasa Indonesia yang siap ditampilkan.
-- Frontend cukup menampilkan `message` (tidak menerjemahkan kode error sendiri).
-- Fungsi tetap SECURITY INVOKER: RLS & GRANT tabel tetap berlaku sebagai pengaman kedua.
-- =============================================================================

-- ---------- Helper ----------
create function private.rupiah(p numeric)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'Rp ' || replace(to_char(coalesce(p, 0), 'FM999,999,999,990'), ',', '.')
$$;

create function private.require_role(variadic roles public.user_role[])
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if private.current_store_id() is null or not private.has_role(variadic roles) then
    raise exception 'Anda tidak punya akses untuk aksi ini.' using errcode = '42501';
  end if;
end;
$$;

revoke all on function private.rupiah(numeric) from public;
revoke all on function private.require_role(public.user_role[]) from public;
grant execute on function private.rupiah(numeric) to authenticated;
grant execute on function private.require_role(public.user_role[]) to authenticated;

-- ---------- Pelanggan: tambah (p_id null) / ubah ----------
create function public.save_customer(
  p_name    text,
  p_phone   text,
  p_address text default null,
  p_notes   text default null,
  p_id      uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_phone text := private.normalize_phone(p_phone);
  v_row   public.customers;
begin
  perform private.require_role('owner', 'cashier');

  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Nama pelanggan wajib diisi.' using errcode = '22023';
  end if;
  if v_phone !~ '^62[0-9]{7,13}$' then
    raise exception 'No. WhatsApp tidak valid (contoh: 0812xxxxxxxx).' using errcode = '22023';
  end if;

  begin
    if p_id is null then
      insert into public.customers (name, phone, address, notes)
      values (trim(p_name), v_phone, nullif(trim(p_address), ''), nullif(trim(p_notes), ''))
      returning * into v_row;
    else
      update public.customers
         set name = trim(p_name), phone = v_phone,
             address = nullif(trim(p_address), ''), notes = nullif(trim(p_notes), '')
       where id = p_id
      returning * into v_row;
      if not found then
        raise exception 'Pelanggan tidak ditemukan.' using errcode = 'P0002';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'No. WhatsApp % sudah terdaftar untuk pelanggan lain.',
      '0' || substr(v_phone, 3) using errcode = '23505';
  end;

  return jsonb_build_object(
    'message', case when p_id is null then 'Pelanggan berhasil ditambahkan.' else 'Pelanggan berhasil diperbarui.' end,
    'data', to_jsonb(v_row)
  );
end;
$$;

-- ---------- Layanan: tambah / ubah (owner) ----------
create function public.save_service(
  p_code           text,
  p_name           text,
  p_category       public.service_category,
  p_price          numeric,
  p_estimated_days int,
  p_description    text default null,
  p_is_active      boolean default true,
  p_id             uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_row  public.services;
begin
  perform private.require_role('owner');

  if v_code !~ '^[A-Z0-9-]{1,10}$' then
    raise exception 'Kode layanan 1–10 karakter: huruf, angka, atau tanda minus (contoh: S01).' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_name, ''))) = 0 then
    raise exception 'Nama layanan wajib diisi.' using errcode = '22023';
  end if;
  if p_category is null then
    raise exception 'Kategori layanan wajib dipilih.' using errcode = '22023';
  end if;
  if p_price is null or p_price < 0 then
    raise exception 'Harga tidak boleh kosong atau minus.' using errcode = '22023';
  end if;
  if p_estimated_days is null or p_estimated_days < 0 then
    raise exception 'Estimasi hari tidak boleh kosong atau minus.' using errcode = '22023';
  end if;

  begin
    if p_id is null then
      insert into public.services (code, name, category, price, estimated_days, description, is_active)
      values (v_code, trim(p_name), p_category, round(p_price), p_estimated_days,
              nullif(trim(p_description), ''), coalesce(p_is_active, true))
      returning * into v_row;
    else
      update public.services
         set code = v_code, name = trim(p_name), category = p_category, price = round(p_price),
             estimated_days = p_estimated_days, description = nullif(trim(p_description), ''),
             is_active = coalesce(p_is_active, true)
       where id = p_id
      returning * into v_row;
      if not found then
        raise exception 'Layanan tidak ditemukan.' using errcode = 'P0002';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'Kode layanan % sudah dipakai.', v_code using errcode = '23505';
  end;

  return jsonb_build_object(
    'message', case when p_id is null then 'Layanan berhasil ditambahkan.' else 'Layanan berhasil diperbarui.' end,
    'data', to_jsonb(v_row)
  );
end;
$$;

-- ---------- Order: ganti return jadi { message, data: order_summaries } ----------
drop function public.create_order(uuid, jsonb, boolean, numeric, text, jsonb);

create function public.create_order(
  p_customer_id uuid,
  p_items       jsonb,
  p_is_express  boolean default false,
  p_discount    numeric default 0,
  p_notes       text default null,
  p_payment     jsonb default null
)
returns jsonb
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

  if p_customer_id is null or not exists (select 1 from public.customers where id = p_customer_id) then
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
  where oi.order_id = v_order.id;

  if v_order.discount > v_subtotal then
    raise exception 'Diskon (%) melebihi subtotal (%).', private.rupiah(v_order.discount), private.rupiah(v_subtotal)
      using errcode = '22023';
  end if;
  v_total := v_subtotal - v_order.discount;

  update public.orders
     set estimated_done_on = (received_at at time zone v_store.timezone)::date + v_max_days
   where id = v_order.id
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

  select to_jsonb(s) into v_summary from public.order_summaries s where s.id = v_order.id;

  return jsonb_build_object(
    'message', format('Order %s berhasil disimpan.', v_order.order_number),
    'data', v_summary
  );
end;
$$;

-- ---------- Grants ----------
revoke execute on function public.save_customer(text, text, text, text, uuid) from public, anon;
revoke execute on function public.save_service(text, text, public.service_category, numeric, int, text, boolean, uuid) from public, anon;
revoke execute on function public.create_order(uuid, jsonb, boolean, numeric, text, jsonb) from public, anon;
grant execute on function public.save_customer(text, text, text, text, uuid) to authenticated;
grant execute on function public.save_service(text, text, public.service_category, numeric, int, text, boolean, uuid) to authenticated;
grant execute on function public.create_order(uuid, jsonb, boolean, numeric, text, jsonb) to authenticated;
