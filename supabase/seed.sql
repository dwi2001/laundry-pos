-- =============================================================================
-- Seed KHUSUS LOKAL (supabase db reset). Tidak dijalankan di production.
-- Login lokal (password semua: password123):
--   owner@laundry.local · kasir@laundry.local · teknisi@laundry.local
-- =============================================================================

insert into public.stores (id, name, phone, address)
values ('11111111-1111-1111-1111-111111111111', 'Laundry Sepatu & Tas (Lokal)', '6281200000000', 'Rumah');

-- ---------- User lokal (profil dibuat otomatis oleh trigger on_auth_user_created) ----------
with u(id, email, full_name, role) as (
  values
    ('aaaaaaaa-0000-0000-0000-000000000001'::uuid, 'owner@laundry.local',   'Owner',   'owner'),
    ('aaaaaaaa-0000-0000-0000-000000000002'::uuid, 'kasir@laundry.local',   'Kasir',   'cashier'),
    ('aaaaaaaa-0000-0000-0000-000000000003'::uuid, 'teknisi@laundry.local', 'Teknisi', 'technician')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('password123', extensions.gen_salt('bf')), now(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'),
                     'store_id', '11111111-1111-1111-1111-111111111111', 'role', u.role),
  jsonb_build_object('full_name', u.full_name), now(), now(),
  '', '', '', ''
from u;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like '%@laundry.local';

-- ---------- Layanan (harga ilustrasi) ----------
insert into public.services (store_id, code, name, category, price, estimated_days, description, sort_order) values
  ('11111111-1111-1111-1111-111111111111', 'S01', 'Fast Clean (bagian luar)',   'shoe',  35000, 1, 'Upper & midsole', 1),
  ('11111111-1111-1111-1111-111111111111', 'S02', 'Deep Clean',                 'shoe',  55000, 3, 'Luar, dalam, insole, tali', 2),
  ('11111111-1111-1111-1111-111111111111', 'S03', 'Deep Clean Suede/Nubuck',    'shoe',  75000, 4, 'Bahan sensitif', 3),
  ('11111111-1111-1111-1111-111111111111', 'S04', 'Unyellowing Sol',            'shoe',  75000, 4, 'Hasil tergantung kondisi', 4),
  ('11111111-1111-1111-1111-111111111111', 'S05', 'Repaint',                    'shoe', 150000, 7, 'Harga mulai dari', 5),
  ('11111111-1111-1111-1111-111111111111', 'S06', 'Reglue Sol',                 'shoe',  60000, 3, null, 6),
  ('11111111-1111-1111-1111-111111111111', 'S07', 'Waterproofing',              'shoe',  30000, 1, 'Add-on', 7),
  ('11111111-1111-1111-1111-111111111111', 'T01', 'Cuci Tas Kanvas/Kain',       'bag',   50000, 3, null, 8),
  ('11111111-1111-1111-1111-111111111111', 'T02', 'Cuci & Perawatan Tas Kulit', 'bag',  100000, 5, 'Harga mulai dari', 9),
  ('11111111-1111-1111-1111-111111111111', 'T03', 'Cuci Tas Ransel',            'bag',   60000, 3, null, 10),
  ('11111111-1111-1111-1111-111111111111', 'T04', 'Repaint Tas',                'bag',  200000, 7, 'Harga mulai dari', 11),
  ('11111111-1111-1111-1111-111111111111', 'L01', 'Cuci Topi',                  'other', 30000, 2, null, 12);

-- ---------- Pelanggan contoh ----------
insert into public.customers (id, store_id, name, phone, address) values
  ('cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Budi Santoso',  '081234567890', 'Jl. Melati No. 5'),
  ('cccccccc-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Sinta Lestari', '085711112222', 'Jl. Kenanga No. 12');

-- ---------- 1 order contoh (dibuat sebagai kasir lewat RPC) ----------
select set_config('request.jwt.claims',
  '{"sub":"aaaaaaaa-0000-0000-0000-000000000002","role":"authenticated"}', true);

select public.create_order(
  'cccccccc-0000-0000-0000-000000000001',
  jsonb_build_array(
    jsonb_build_object(
      'item_type', 'Sneakers', 'brand', 'Nike', 'color', 'Putih', 'size', '42',
      'initial_condition', 'Sol agak menguning, tidak ada sobek', 'condition_agreed', true,
      'services', jsonb_build_array(
        jsonb_build_object('service_id', (select id from public.services where code = 'S02')),
        jsonb_build_object('service_id', (select id from public.services where code = 'S04'))
      )
    ),
    jsonb_build_object(
      'item_type', 'Tas Ransel', 'brand', 'Eiger', 'color', 'Hitam',
      'initial_condition', 'Resleting depan agak seret', 'condition_agreed', true,
      'services', jsonb_build_array(
        jsonb_build_object('service_id', (select id from public.services where code = 'T03'))
      )
    )
  ),
  p_payment => '{"type":"dp","method":"qris","amount":50000}'
);
