-- =============================================================================
-- Hak akses Data API (GRANT) eksplisit.
-- Project Supabase baru tidak lagi otomatis memberi SELECT/INSERT/UPDATE/DELETE
-- ke anon/authenticated untuk tabel baru. Supabase lokal masih memberi semua hak,
-- jadi di sini hak dicabut dulu lalu diberikan seminimal mungkin agar lokal = production.
-- RLS tetap menjadi pembatas baris; GRANT hanya membuka "pintu" tabelnya.
--
-- ⚠️ Setiap tabel/view BARU di migration berikutnya wajib menambahkan GRANT-nya sendiri.
-- =============================================================================

grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from anon, authenticated;

-- ---------- authenticated ----------
grant select, update                 on public.stores              to authenticated;
grant select, update                 on public.profiles            to authenticated;
grant select, insert, update, delete on public.customers           to authenticated;
grant select, insert, update, delete on public.services            to authenticated;
grant select, insert, update, delete on public.orders              to authenticated;
grant select, insert, update, delete on public.order_items         to authenticated;
grant select, insert, update, delete on public.order_item_services to authenticated;
grant select, insert,         delete on public.item_photos         to authenticated;
grant select, insert, update, delete on public.payments            to authenticated;
grant select                         on public.status_logs         to authenticated;
grant select, insert, update, delete on public.expenses            to authenticated;
grant select                         on public.order_summaries     to authenticated;
-- order_counters: tanpa grant (hanya diakses lewat private.next_order_number)

-- ---------- anon ----------
-- Tidak ada akses tabel. Halaman status pelanggan memakai RPC get_public_status (sudah di-grant).
