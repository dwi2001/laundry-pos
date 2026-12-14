// Edge Function: aksi akun yang butuh Admin API Supabase (service role), khusus owner.
//   POST { action: 'create', email, password, full_name, role }
//   POST { action: 'reset_password', user_id, password }
// Respons sama dengan RPC tulis: 200 { message, data } · gagal: 4xx { message }.
// Service role key hanya ada di sini (otomatis dari Supabase), tidak pernah di frontend.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ROLES = ['owner', 'cashier', 'technician'] as const
type Role = (typeof ROLES)[number]

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

function validPassword(password: unknown): string {
  if (typeof password !== 'string' || password.length < 8) {
    throw new HttpError(400, 'Password minimal 8 karakter.')
  }
  return password
}

/** Pemanggil wajib owner aktif; kembalikan id & store_id-nya. */
async function requireOwner(req: Request) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new HttpError(401, 'Sesi habis. Silakan login ulang.')
  const { data: auth, error } = await admin.auth.getUser(token)
  if (error || !auth.user) throw new HttpError(401, 'Sesi habis. Silakan login ulang.')
  const { data: me } = await admin
    .from('profiles')
    .select('id, store_id, role, is_active')
    .eq('id', auth.user.id)
    .maybeSingle()
  if (!me?.is_active || me.role !== 'owner') throw new HttpError(403, 'Anda tidak punya akses untuk aksi ini.')
  return me as { id: string; store_id: string }
}

async function createUser(owner: { store_id: string }, body: Record<string, unknown>) {
  const email = String(body.email ?? '').trim().toLowerCase()
  const fullName = String(body.full_name ?? '').trim()
  const role = body.role as Role
  if (!fullName) throw new HttpError(400, 'Nama wajib diisi.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Format email tidak valid.')
  if (!ROLES.includes(role)) throw new HttpError(400, 'Role tidak valid.')
  const password = validPassword(body.password)

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
    // app_metadata hanya bisa diisi service role → trigger handle_new_user membuat profil.
    app_metadata: { store_id: owner.store_id, role },
  })
  if (error) {
    if (/already (been )?registered|exists/i.test(error.message)) throw new HttpError(409, `Email ${email} sudah terdaftar.`)
    throw new HttpError(400, error.message)
  }
  return {
    message: `Akun ${fullName} berhasil dibuat. Login dengan ${email} dan password yang tadi diisi.`,
    data: { id: data.user.id, email, full_name: fullName, role },
  }
}

async function resetPassword(owner: { id: string; store_id: string }, body: Record<string, unknown>) {
  const userId = String(body.user_id ?? '')
  const password = validPassword(body.password)
  if (userId === owner.id) throw new HttpError(400, 'Untuk akun sendiri, pakai menu Ganti password.')
  const { data: target } = await admin
    .from('profiles')
    .select('id, full_name')
    .eq('id', userId)
    .eq('store_id', owner.store_id)
    .maybeSingle()
  if (!target) throw new HttpError(404, 'Akun tidak ditemukan.')

  const { error } = await admin.auth.admin.updateUserById(userId, { password })
  if (error) throw new HttpError(400, error.message)
  return { message: `Password ${target.full_name} berhasil diganti. Berikan password baru ke yang bersangkutan.`, data: { id: userId } }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json(405, { message: 'Method tidak didukung.' })
  try {
    const owner = await requireOwner(req)
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    switch (body.action) {
      case 'create':
        return json(200, await createUser(owner, body))
      case 'reset_password':
        return json(200, await resetPassword(owner, body))
      default:
        return json(400, { message: 'Aksi tidak dikenal.' })
    }
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { message: err.message })
    console.error(err)
    return json(500, { message: 'Terjadi kesalahan di server. Coba lagi.' })
  }
})
