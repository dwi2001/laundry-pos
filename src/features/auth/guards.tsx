import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import type { UserRole } from '../../api/auth'
import { FullScreenMessage } from '../../components/layout/FullScreenMessage'
import { useAuth } from './auth-context'
import { homePathForRole } from './roles'

const buttonClass = 'rounded-lg border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-50'

/** Wajib login + profil toko aktif. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, error, signOut, retry, recovery } = useAuth()
  const location = useLocation()

  // Datang dari link reset password → wajib buat password baru dulu.
  if (recovery && status !== 'signed_out' && status !== 'loading') return <Navigate to="/reset-password" replace />

  switch (status) {
    case 'loading':
      return <FullScreenMessage title="Memuat…" />
    case 'unconfigured':
    case 'signed_out': {
      const redirect = encodeURIComponent(location.pathname + location.search)
      return <Navigate to={`/login?redirect=${redirect}`} replace />
    }
    case 'no_profile':
      return (
        <FullScreenMessage title="Akun belum aktif">
          <p>Akun ini belum terhubung ke toko atau sudah dinonaktifkan. Hubungi owner.</p>
          <button type="button" className={buttonClass} onClick={() => void signOut()}>
            Keluar
          </button>
        </FullScreenMessage>
      )
    case 'error':
      return (
        <FullScreenMessage title="Gagal memuat akun">
          <p>{error}</p>
          <div className="flex justify-center gap-2">
            <button type="button" className={buttonClass} onClick={retry}>
              Coba lagi
            </button>
            <button type="button" className={buttonClass} onClick={() => void signOut()}>
              Keluar
            </button>
          </div>
        </FullScreenMessage>
      )
    case 'signed_in':
      return children
  }
}

/** Batasi halaman per role; role lain diarahkan ke halaman utamanya. Dipakai di dalam RequireAuth. */
export function RequireRole({ roles, children }: { roles: readonly UserRole[]; children: ReactNode }) {
  const { profile } = useAuth()
  if (!profile) return null
  if (!roles.includes(profile.role)) return <Navigate to={homePathForRole(profile.role)} replace />
  return children
}

export function HomeRedirect() {
  const { profile } = useAuth()
  return <Navigate to={profile ? homePathForRole(profile.role) : '/login'} replace />
}
