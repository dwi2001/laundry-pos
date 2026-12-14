-- =============================================================================
-- Pengeluaran: tulis WAJIB lewat RPC (pola sama dengan migration 000008).
--   save_expense   : kasir & owner mencatat; hanya owner yang boleh mengubah.
--   delete_expense : hanya owner.
-- Baca tetap langsung ke tabel (RLS: owner semua, kasir hanya catatannya sendiri).
-- Tanggal tidak boleh di masa depan (zona waktu toko).
-- =============================================================================

create function private.expense_category_label(p public.expense_category)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p
    when 'material'  then 'Bahan'
    when 'equipment' then 'Peralatan'
    when 'rent'      then 'Sewa'
    when 'salary'    then 'Gaji'
    when 'utility'   then 'Listrik/air/internet'
    when 'marketing' then 'Promosi'
    else 'Lainnya'
  end
$$;

-- ---------- Tambah (p_id null) / ubah ----------
create function public.save_expense(
  p_category    public.expense_category,
  p_amount      numeric,
  p_spent_on    date default null,
  p_description text default null,
  p_id          uuid default null
)
returns jsonb
language plpgsql
security definer   -- user tidak punya izin tulis langsung; akses & toko dicek manual di sini
set search_path = ''
as $$
declare
  v_store_id uuid := private.current_store_id();
  v_today    date;
  v_amount   numeric := round(coalesce(p_amount, 0));
  v_desc     text := nullif(trim(p_description), '');
  v_row      public.expenses;
begin
  perform private.require_role('owner', 'cashier');
  if p_id is not null and not private.has_role('owner') then
    raise exception 'Hanya owner yang bisa mengubah pengeluaran.' using errcode = '42501';
  end if;

  select (now() at time zone s.timezone)::date into v_today from public.stores s where s.id = v_store_id;

  if p_category is null then
    raise exception 'Kategori pengeluaran wajib dipilih.' using errcode = '22023';
  end if;
  if v_amount <= 0 then
    raise exception 'Nominal harus lebih dari 0.' using errcode = '22023';
  end if;
  if p_spent_on is not null and p_spent_on > v_today then
    raise exception 'Tanggal pengeluaran tidak boleh di masa depan.' using errcode = '22023';
  end if;
  if p_category = 'other' and v_desc is null then
    raise exception 'Keterangan wajib diisi untuk kategori Lainnya.' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.expenses (store_id, category, amount, description, spent_on, created_by)
    values (v_store_id, p_category, v_amount, v_desc, coalesce(p_spent_on, v_today), auth.uid())
    returning * into v_row;
  else
    update public.expenses
       set category = p_category, amount = v_amount, description = v_desc,
           spent_on = coalesce(p_spent_on, spent_on)
     where id = p_id and store_id = v_store_id
    returning * into v_row;
    if not found then
      raise exception 'Pengeluaran tidak ditemukan.' using errcode = 'P0002';
    end if;
  end if;

  return jsonb_build_object(
    'message', format('Pengeluaran %s (%s) berhasil %s.', private.rupiah(v_row.amount),
                      private.expense_category_label(v_row.category),
                      case when p_id is null then 'dicatat' else 'diperbarui' end),
    'data', to_jsonb(v_row)
  );
end;
$$;

-- ---------- Hapus ----------
create function public.delete_expense(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.expenses;
begin
  perform private.require_role('owner');
  delete from public.expenses where id = p_id and store_id = private.current_store_id()
  returning * into v_row;
  if not found then
    raise exception 'Pengeluaran tidak ditemukan.' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'message', format('Pengeluaran %s (%s) dihapus.', private.rupiah(v_row.amount),
                      private.expense_category_label(v_row.category)),
    'data', to_jsonb(v_row)
  );
end;
$$;

revoke all on function private.expense_category_label(public.expense_category) from public;
grant execute on function private.expense_category_label(public.expense_category) to authenticated;
revoke execute on function public.save_expense(public.expense_category, numeric, date, text, uuid) from public, anon;
revoke execute on function public.delete_expense(uuid) from public, anon;
grant execute on function public.save_expense(public.expense_category, numeric, date, text, uuid) to authenticated;
grant execute on function public.delete_expense(uuid) to authenticated;

-- ---------- Cabut izin tulis langsung ----------
revoke insert, update, delete on public.expenses from authenticated, anon;
drop policy expenses_insert on public.expenses;
drop policy expenses_update on public.expenses;
drop policy expenses_delete on public.expenses;
