import type { StatusLog } from '../../api/orders'
import { ROLE_LABEL } from '../auth/roles'

/** "Sari (Kasir)"; "-" kalau akun pengubahnya sudah dihapus. */
export function changedBy(log: StatusLog | undefined): string {
  const p = log?.changed_by_profile
  if (!p) return '-'
  const role = ROLE_LABEL[p.role]
  return p.full_name.toLowerCase() === role.toLowerCase() ? p.full_name : `${p.full_name} (${role})`
}
