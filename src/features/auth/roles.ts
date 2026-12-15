import type { UserRole } from '../../api/auth'

export const ROLE_LABEL: Record<UserRole, string> = {
  owner: 'Owner',
  cashier: 'Kasir',
  technician: 'Teknisi',
}

const ALL: UserRole[] = ['owner', 'cashier', 'technician']

/** Satu sumber kebenaran: menu navigasi + role yang boleh membuka route-nya. */
export const ROUTES = [
  { path: '/kasir', label: 'Kasir', roles: ['owner', 'cashier'] },
  { path: '/order', label: 'Order', roles: ['owner', 'cashier'] },
  { path: '/antrean', label: 'Antrean', roles: ALL },
  { path: '/pengeluaran', label: 'Pengeluaran', roles: ['owner', 'cashier'] },
  { path: '/dashboard', label: 'Dashboard', roles: ['owner'] },
  { path: '/master', label: 'Master', roles: ['owner', 'cashier'] },
  { path: '/pengaturan', label: 'Pengaturan', roles: ['owner'] },
] as const satisfies ReadonlyArray<{ path: string; label: string; roles: readonly UserRole[] }>

export type AppPath = (typeof ROUTES)[number]['path']

export function rolesFor(path: AppPath): readonly UserRole[] {
  return ROUTES.find((r) => r.path === path)!.roles
}

export function navForRole(role: UserRole) {
  return ROUTES.filter((r) => (r.roles as readonly UserRole[]).includes(role))
}

export function homePathForRole(role: UserRole): AppPath {
  return role === 'technician' ? '/antrean' : '/kasir'
}

/** Cegah open redirect: hanya path internal (/xxx), bukan //domain atau URL penuh. */
export function safeRedirect(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null
  if (value.startsWith('/login')) return null
  return value
}
