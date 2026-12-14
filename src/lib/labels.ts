// Label tampilan (bahasa Indonesia) untuk nilai enum database; dipakai lintas fitur.
import type { ItemStatus, PaymentMethod, PaymentType } from '../api/orders'
import type { ServiceCategory } from '../api/services'
import type { ExpenseCategory } from '../api/expenses'

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  queued: 'Antre',
  in_progress: 'Dikerjakan',
  qc: 'Cek kualitas',
  done: 'Selesai',
  picked_up: 'Diambil',
  complaint: 'Komplain',
  cancelled: 'Batal',
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  in_progress: 'Diproses',
  ready: 'Siap diambil',
  picked_up: 'Sudah diambil',
  cancelled: 'Batal',
  empty: '-',
}

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  paid: 'Lunas',
  partial: 'Belum lunas (DP)',
  unpaid: 'Belum bayar',
}

export const PAYMENT_TYPE_LABEL: Record<PaymentType, string> = {
  dp: 'DP / cicilan',
  settlement: 'Pelunasan',
  refund: 'Refund',
}

/** Kelas warna badge (Tailwind) per status. */
export const STATUS_TONE: Record<string, string> = {
  in_progress: 'bg-sky-100 text-sky-800',
  queued: 'bg-slate-100 text-slate-700',
  qc: 'bg-violet-100 text-violet-800',
  ready: 'bg-emerald-100 text-emerald-800',
  done: 'bg-emerald-100 text-emerald-800',
  picked_up: 'bg-slate-200 text-slate-700',
  complaint: 'bg-amber-100 text-amber-800',
  cancelled: 'bg-red-100 text-red-700',
  paid: 'bg-emerald-100 text-emerald-800',
  partial: 'bg-amber-100 text-amber-800',
  unpaid: 'bg-red-100 text-red-700',
}

export const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  shoe: 'Sepatu',
  bag: 'Tas',
  other: 'Lainnya',
}

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
}

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  material: 'Bahan',
  equipment: 'Peralatan',
  rent: 'Sewa',
  salary: 'Gaji',
  utility: 'Listrik/air/internet',
  marketing: 'Promosi',
  other: 'Lainnya',
}
