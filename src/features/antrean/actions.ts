// Tombol yang ditawarkan di board per status (tampilan saja).
// Transisi sah, hak akses, alasan wajib & syarat lunas tetap diputuskan backend (set_item_status).
import type { UserRole } from '../../api/auth'
import type { BoardStatus, ItemStatus } from '../../api/queue'

export interface StatusAction {
  to: ItemStatus
  label: string
  /** Minta alasan/catatan sebelum dikirim (wajib untuk komplain & batal). */
  needsNote?: boolean
  /** Hanya untuk owner/kasir. */
  staffOnly?: boolean
  tone?: 'primary' | 'secondary' | 'danger'
}

const ACTIONS: Record<BoardStatus, StatusAction[]> = {
  queued: [
    { to: 'in_progress', label: 'Mulai kerjakan', tone: 'primary' },
    { to: 'cancelled', label: 'Batalkan', needsNote: true, staffOnly: true, tone: 'danger' },
  ],
  in_progress: [
    { to: 'qc', label: 'Kirim ke QC', tone: 'primary' },
    { to: 'queued', label: 'Kembalikan ke antre' },
    { to: 'cancelled', label: 'Batalkan', needsNote: true, staffOnly: true, tone: 'danger' },
  ],
  qc: [
    { to: 'done', label: 'Lolos QC → Selesai', tone: 'primary' },
    { to: 'in_progress', label: 'Kerjakan ulang', needsNote: true },
  ],
  done: [
    { to: 'picked_up', label: 'Diambil pelanggan', staffOnly: true, tone: 'primary' },
    { to: 'qc', label: 'Cek ulang (QC)' },
    { to: 'complaint', label: 'Komplain', needsNote: true, tone: 'danger' },
  ],
  complaint: [
    { to: 'in_progress', label: 'Kerjakan ulang', tone: 'primary' },
    { to: 'done', label: 'Tandai selesai' },
  ],
}

export function actionsFor(status: ItemStatus, role: UserRole): StatusAction[] {
  const list = (ACTIONS as Partial<Record<ItemStatus, StatusAction[]>>)[status] ?? []
  return role === 'technician' ? list.filter((a) => !a.staffOnly) : list
}

/** Status estimasi relatif terhadap hari ini (YYYY-MM-DD, zona toko). */
export function dueState(estimatedDoneOn: string | null, status: ItemStatus, today: string): 'late' | 'today' | null {
  if (!estimatedDoneOn || status === 'done' || status === 'picked_up' || status === 'cancelled') return null
  if (estimatedDoneOn < today) return 'late'
  if (estimatedDoneOn === today) return 'today'
  return null
}
