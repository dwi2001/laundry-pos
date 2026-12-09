import { NavLink, Outlet } from 'react-router'
import { useAuth } from '../../features/auth/auth-context'
import { navForRole, ROLE_LABEL } from '../../features/auth/roles'

export function AppLayout() {
  const { profile, signOut } = useAuth()
  if (!profile) return null

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <header className="bg-brand text-white">
        <div className="flex items-center justify-between gap-3 px-4 pt-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{profile.store.name}</p>
            <p className="truncate text-xs text-white/75">
              {profile.fullName} · {ROLE_LABEL[profile.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="shrink-0 rounded-lg border border-white/30 px-3 py-1.5 text-sm hover:bg-white/10"
          >
            Keluar
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 py-2 text-sm">
          {navForRole(profile.role).map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 whitespace-nowrap ${isActive ? 'bg-white/20 font-medium' : 'hover:bg-white/10'}`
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
    </div>
  )
}
