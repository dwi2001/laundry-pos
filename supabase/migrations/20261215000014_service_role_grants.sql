-- =============================================================================
-- Hak tabel untuk service_role (Edge Function) dibuat eksplisit.
-- Project Supabase baru juga TIDAK memberi hak tabel otomatis ke service_role
-- (lokal masih memberi semua) → di production admin-users gagal membaca profiles
-- dan menolak owner dengan "Anda tidak punya akses untuk aksi ini.".
-- Lokal disamakan dengan production: semua dicabut, lalu diberi seminimal mungkin.
--
-- ⚠️ Edge Function yang membaca/menulis tabel langsung wajib menambahkan GRANT-nya di sini.
--    (cleanup-photos hanya memanggil RPC security definer, jadi tidak butuh hak tabel.)
-- =============================================================================

revoke all on all tables in schema public from service_role;

-- admin-users: cek pemanggil adalah owner aktif & target reset password satu toko.
grant select on public.profiles to service_role;
