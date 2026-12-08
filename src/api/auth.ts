// Semua akses data lewat folder src/api — komponen tidak memanggil supabase langsung.
import { getSupabase } from '../lib/supabase'
import type { Database } from '../lib/database.types'

export type UserRole = Database['public']['Enums']['user_role']

export interface Profile {
  id: string
  fullName: string
  role: UserRole
  store: { id: string; name: string }
}

const AUTH_ERRORS: Array<[RegExp, string]> = [
  [/invalid login credentials/i, 'Email atau password salah.'],
  [/email not confirmed/i, 'Email belum dikonfirmasi. Hubungi owner.'],
  [/too many requests|rate limit/i, 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'],
  [/failed to fetch|network/i, 'Tidak bisa terhubung ke server. Cek koneksi internet.'],
]

export function translateAuthError(message: string): string {
  return AUTH_ERRORS.find(([re]) => re.test(message))?.[1] ?? message
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new Error(translateAuthError(error.message))
}

export async function signOut(): Promise<void> {
  await getSupabase().auth.signOut()
}

/** null = user ada tapi belum terhubung ke toko / nonaktif. */
export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('id, full_name, role, store:stores(id, name)')
    .eq('id', userId)
    .eq('is_active', true)
    .maybeSingle()

  if (error) throw new Error(translateAuthError(error.message))
  if (!data?.store) return null
  return { id: data.id, fullName: data.full_name, role: data.role, store: data.store }
}
