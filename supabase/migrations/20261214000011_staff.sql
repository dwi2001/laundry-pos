-- =============================================================================
-- Manajemen user (owner).
--   list_staff   : daftar akun di toko + email & login terakhir (dari auth.users).
--   update_staff : ubah nama, role, aktif/nonaktif. Akun nonaktif tidak bisa
--                  mengakses data apa pun (current_store_id() = null).
-- Membuat akun & reset password butuh Admin API → Edge Function `admin-users`.
-- Owner tidak bisa mengubah role / menonaktifkan dirinya sendiri, supaya toko
-- tidak pernah kehilangan owner aktif.
-- =============================================================================

create function public.list_staff()
returns table (
  id              uuid,
  full_name       text,
  role            public.user_role,
  is_active       boolean,
  email           text,
  last_sign_in_at timestamptz,
  created_at      timestamptz
)
language plpgsql
stable
security definer   -- perlu membaca auth.users; toko & role dicek manual
set search_path = ''
as $$
begin
  perform private.require_role('owner');
  return query
    select p.id, p.full_name, p.role, p.is_active, u.email::text, u.last_sign_in_at, p.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.store_id = private.current_store_id()
    order by p.is_active desc, p.role, lower(p.full_name);
end;
$$;

create function public.update_staff(
  p_id        uuid,
  p_full_name text,
  p_role      public.user_role,
  p_is_active boolean
)
returns jsonb
language plpgsql
security definer   -- izin UPDATE langsung ke profiles dicabut di bawah
set search_path = ''
as $$
declare
  v_old public.profiles;
  v_row public.profiles;
  v_msg text;
begin
  perform private.require_role('owner');

  select * into v_old from public.profiles
  where id = p_id and store_id = private.current_store_id()
  for update;
  if not found then
    raise exception 'Akun tidak ditemukan.' using errcode = 'P0002';
  end if;
  if length(trim(coalesce(p_full_name, ''))) = 0 then
    raise exception 'Nama wajib diisi.' using errcode = '22023';
  end if;
  if p_role is null or p_is_active is null then
    raise exception 'Role dan status wajib diisi.' using errcode = '22023';
  end if;
  if p_id = auth.uid() and (p_role <> v_old.role or not p_is_active) then
    raise exception 'Anda tidak bisa mengubah role atau menonaktifkan akun sendiri.' using errcode = '42501';
  end if;

  update public.profiles
     set full_name = trim(p_full_name), role = p_role, is_active = p_is_active
   where id = p_id
  returning * into v_row;

  v_msg := case
    when v_old.is_active and not v_row.is_active then format('Akun %s dinonaktifkan. Akun ini tidak bisa lagi mengakses data toko.', v_row.full_name)
    when not v_old.is_active and v_row.is_active then format('Akun %s diaktifkan kembali.', v_row.full_name)
    else format('Akun %s berhasil diperbarui.', v_row.full_name)
  end;
  return jsonb_build_object('message', v_msg, 'data', to_jsonb(v_row));
end;
$$;

revoke execute on function public.list_staff() from public, anon;
revoke execute on function public.update_staff(uuid, text, public.user_role, boolean) from public, anon;
grant execute on function public.list_staff() to authenticated;
grant execute on function public.update_staff(uuid, text, public.user_role, boolean) to authenticated;

-- ---------- Cabut izin tulis langsung ----------
revoke update on public.profiles from authenticated, anon;
drop policy profiles_update on public.profiles;

-- ---------- Profil otomatis: juga saat app_metadata diisi lewat UPDATE ----------
-- Admin API (auth.admin.createUser) menyimpan user dulu, lalu mengisi app_metadata
-- dengan UPDATE terpisah; trigger yang hanya AFTER INSERT tidak melihat store_id.
create or replace function private.handle_new_user()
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
    )
    on conflict (id) do nothing;  -- profil yang sudah ada tidak ditimpa (role diubah lewat update_staff)
  end if;
  return new;
end;
$$;

create trigger on_auth_user_app_metadata_updated
  after update of raw_app_meta_data on auth.users
  for each row
  when (old.raw_app_meta_data is distinct from new.raw_app_meta_data)
  execute function private.handle_new_user();
