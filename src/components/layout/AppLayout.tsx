import { useEffect, useState } from 'react'
import { runDailyPhotoCleanup } from '../../api/photos'
import { NavLink, Outlet } from 'react-router'
import { AccountSheet } from '../../features/auth/AccountSheet'
import { useAuth } from '../../features/auth/auth-context'
import { navForRole, ROLE_LABEL } from '../../features/auth/roles'

export function AppLayout() {
  const { profile } = useAuth()
  const [accountOpen, setAccountOpen] = useState(false)
  // Hapus foto yang sudah lewat 14 hari setelah diambil (maks. 1x sehari per perangkat).
  useEffect(() => runDailyPhotoCleanup(new Date().toLocaleDateString('en-CA')), [])
  if (!profile) return null

  return (
    <div className="flex h-full flex-col bg-canvas text-slate-900">
      <header className="relative z-10 rounded-b-3xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-lg shadow-brand/20">
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/15 text-sm font-bold ring-1 ring-white/20">
              {profile.store.name.trim().charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
            <p className="truncate font-semibold">{profile.store.name}</p>
            <p className="truncate text-xs text-white/75">
              {profile.fullName} · {ROLE_LABEL[profile.role]}
            </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            className="shrink-0 rounded-full bg-white/10 px-3.5 py-1.5 text-sm ring-1 ring-white/20 transition hover:bg-white/20 active:scale-95"
          >
            Akun
          </button>
        </div>
        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pt-3 pb-3.5 text-sm">
          {navForRole(profile.role).map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `rounded-full px-3.5 py-1.5 whitespace-nowrap transition ${
                  isActive ? 'bg-white font-semibold text-brand shadow-sm' : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      {/* relative: elemen absolute (mis. sr-only) tetap di dalam area scroll ini, tidak memanjangkan dokumen */}
      <main className="relative flex-1 overflow-auto p-4">
        <Outlet />
      </main>
      <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  )
}
