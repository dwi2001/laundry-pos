import { NavLink, Outlet } from 'react-router'
import { isSupabaseConfigured } from '../lib/supabase'

const NAV = [
  { to: '/kasir', label: 'Kasir' },
  { to: '/antrean', label: 'Antrean' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/master', label: 'Master' },
]

export function AppLayout() {
  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900">
      <header className="flex items-center gap-4 bg-brand px-4 py-3 text-white">
        <span className="font-semibold">Laundry POS</span>
        <nav className="flex gap-1 overflow-x-auto text-sm">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded px-3 py-1.5 ${isActive ? 'bg-white/20 font-medium' : 'hover:bg-white/10'}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      {!isSupabaseConfigured && (
        <div className="bg-amber-100 px-4 py-2 text-sm text-amber-900">
          Supabase belum dikonfigurasi. Salin <code>.env.example</code> ke <code>.env.local</code>.
        </div>
      )}
      <main className="flex-1 overflow-auto p-4">
        <Outlet />
      </main>
    </div>
  )
}
