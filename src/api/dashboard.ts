import { getSupabase } from '../lib/supabase'
import type { ItemStatus, PaymentMethod } from './orders'
import { toAppError } from './errors'

export interface DashboardItem {
  order_id: string
  order_number: string
  tag_code: string
  item_type: string
  brand: string | null
  customer_name: string
  /** Jumlah hari terlambat / sejak selesai. */
  days: number
}

export interface OverdueItem extends DashboardItem {
  status: ItemStatus
  is_express: boolean
  estimated_done_on: string
}

export interface UnclaimedItem extends DashboardItem {
  done_at: string
}

export type QueueStatus = 'queued' | 'in_progress' | 'qc' | 'complaint' | 'done'

export interface Dashboard {
  today: string
  from: string
  to: string
  pickup_reminder_days: number
  queue: Record<QueueStatus, number>
  overdue_count: number
  /** Maksimal 20 teratas (paling lama terlambat). */
  overdue: OverdueItem[]
  unclaimed_count: number
  unclaimed: UnclaimedItem[]
  receivable: { count: number; amount: number }
  finance: {
    orders: number
    items: number
    sales: number
    cash_in: number
    refund: number
    expenses: number
    /** Bersih per metode (refund dikurangkan). */
    by_method: Record<PaymentMethod, number>
  }
  by_service: Array<{ name: string; qty: number; amount: number }>
}

/** Angka dashboard owner untuk periode [from, to] (YYYY-MM-DD, tanggal lokal toko). */
export async function getDashboard(from: string, to: string): Promise<Dashboard> {
  const { data, error } = await getSupabase().rpc('get_dashboard', { p_from: from, p_to: to })
  if (error) throw toAppError(error)
  return data as unknown as Dashboard
}
