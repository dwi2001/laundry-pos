-- =============================================================================
-- RPC pembayaran setelah order dibuat: DP tambahan / pelunasan / refund.
-- Pola sama dengan migration 000005: berhasil → { message, data: order_summaries },
-- gagal → exception dengan pesan siap tampil.
-- =============================================================================

create function public.add_payment(
  p_order_id  uuid,
  p_amount    numeric,
  p_method    public.payment_method,
  p_is_refund boolean default false,
  p_notes     text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_amount  numeric := round(coalesce(p_amount, 0));
  v_sum     public.order_summaries;
  v_type    public.payment_type;
  v_message text;
begin
  perform private.require_role('owner', 'cashier');

  -- Kunci baris order agar 2 kasir yang mencatat bersamaan tidak membuat bayar lebih.
  perform 1 from public.orders where id = p_order_id for update;
  select * into v_sum from public.order_summaries where id = p_order_id;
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

  insert into public.payments (order_id, type, method, amount, notes)
  values (p_order_id, v_type, p_method, v_amount, nullif(trim(p_notes), ''));

  return jsonb_build_object(
    'message', v_message,
    'data', (select to_jsonb(s) from public.order_summaries s where s.id = p_order_id)
  );
end;
$$;

revoke execute on function public.add_payment(uuid, numeric, public.payment_method, boolean, text) from public, anon;
grant execute on function public.add_payment(uuid, numeric, public.payment_method, boolean, text) to authenticated;
