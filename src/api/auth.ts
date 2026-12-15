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
  [/should be different from the old password/i, 'Password baru harus berbeda dari password lama.'],
  [/password should be at least|weak password/i, 'Password terlalu lemah. Gunakan minimal 8 karakter.'],
  [/auth session missing|session.*expired|jwt expired/i, 'Link sudah kedaluwarsa atau sudah dipakai. Minta link baru.'],
]

/** Panjang minimal password di aplikasi (sama dengan Edge Function admin-users). */
export const MIN_PASSWORD_LENGTH = 8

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

/** Ganti password sendiri. Password lama dicek ulang dulu supaya HP yang tertinggal login tidak bisa dipakai mengganti password. */
export async function changePassword(email: string, currentPassword: string, newPassword: string): Promise<void> {
  const supabase = getSupabase()
  const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: currentPassword })
  if (checkError) {
    throw new Error(/invalid login credentials/i.test(checkError.message) ? 'Password lama salah.' : translateAuthError(checkError.message))
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw new Error(translateAuthError(error.message))
}

/** Kirim email berisi link reset password. Selalu "berhasil" agar tidak membocorkan email mana yang terdaftar. */
export async function requestPasswordReset(
  email: string,
  redirectTo = `${window.location.origin}/reset-password`,
): Promise<void> {
  const { error } = await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo })
  if (error && /failed to fetch|network|rate limit|too many/i.test(error.message)) throw new Error(translateAuthError(error.message))
}

/** Simpan password baru setelah membuka link reset (sesi pemulihan sudah aktif). */
export async function setNewPassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password })
  if (error) throw new Error(translateAuthError(error.message))
}
