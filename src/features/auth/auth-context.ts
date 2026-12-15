import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Profile } from '../../api/auth'

export type AuthStatus =
  | 'unconfigured' // env Supabase belum diisi
  | 'loading'
  | 'signed_out'
  | 'no_profile' // login berhasil tapi belum terhubung ke toko / nonaktif
  | 'error' // gagal memuat profil (mis. offline)
  | 'signed_in'

export interface AuthContextValue {
  status: AuthStatus
  session: Session | null
  profile: Profile | null
  error: string | null
  /** true setelah membuka link reset password: user wajib membuat password baru dulu. */
  recovery: boolean
  endRecovery: () => void
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  retry: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return ctx
}
