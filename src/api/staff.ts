import { FunctionsHttpError } from '@supabase/supabase-js'
import { getSupabase } from '../lib/supabase'
import type { Database, Tables } from '../lib/database.types'
import type { UserRole } from './auth'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

export type Staff = Database['public']['Functions']['list_staff']['Returns'][number]

export interface NewStaff {
  full_name: string
  email: string
  role: UserRole
  password: string
}

/** Semua akun di toko (owner). Email & login terakhir diambil dari auth.users oleh RPC. */
export async function listStaff(): Promise<Staff[]> {
  const { data, error } = await getSupabase().rpc('list_staff')
  if (error) throw toAppError(error)
  return data
}

/** Ubah nama / role / aktif. Larangan ubah akun sendiri & pesan ada di RPC update_staff. */
export function updateStaff(
  id: string,
  input: { full_name: string; role: UserRole; is_active: boolean },
): Promise<RpcResult<Tables<'profiles'>>> {
  return callRpc<Tables<'profiles'>, 'update_staff'>('update_staff', {
    p_id: id,
    p_full_name: input.full_name,
    p_role: input.role,
    p_is_active: input.is_active,
  })
}

/** Panggil Edge Function admin-users; gagal → Error berisi pesan dari function. */
async function callAdmin<T>(body: Record<string, unknown>): Promise<RpcResult<T>> {
  const { data, error } = await getSupabase().functions.invoke('admin-users', { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = (await error.context.json().catch(() => null)) as { message?: string } | null
      throw new Error(payload?.message ?? 'Permintaan ditolak server.')
    }
    throw new Error('Tidak bisa terhubung ke server. Cek koneksi internet.')
  }
  return data as RpcResult<T>
}

export function createStaff(input: NewStaff) {
  return callAdmin<{ id: string; email: string; full_name: string; role: UserRole }>({ action: 'create', ...input })
}

export function resetStaffPassword(userId: string, password: string) {
  return callAdmin<{ id: string }>({ action: 'reset_password', user_id: userId, password })
}

/** Password sementara acak yang mudah dibacakan (tanpa huruf mirip: 0/O, 1/l/I). */
export function generatePassword(length = 10): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(length))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}
