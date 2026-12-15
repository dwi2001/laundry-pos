import { getSupabase } from '../lib/supabase'
import type { Enums, Tables } from '../lib/database.types'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

export type ItemStatus = Enums<'item_status'>

/** Status yang tampil di board antrean (Diambil & Batal dilihat dari detail nota). */
export const BOARD_STATUSES = ['queued', 'in_progress', 'qc', 'done', 'complaint'] as const satisfies readonly ItemStatus[]
export type BoardStatus = (typeof BOARD_STATUSES)[number]

export type QueueItem = Tables<'order_items'> & {
  order: Pick<Tables<'orders'>, 'id' | 'order_number' | 'is_express' | 'estimated_done_on' | 'received_at'> & {
    customer: Pick<Tables<'customers'>, 'name'> | null
  }
  order_item_services: Pick<Tables<'order_item_services'>, 'service_name'>[]
  item_photos: { count: number }[]
}

const QUEUE_SELECT = `*,
  order:orders!order_items_order_id_store_id_fkey(id, order_number, is_express, estimated_done_on, received_at,
    customer:customers!orders_customer_id_store_id_fkey(name)),
  order_item_services(service_name),
  item_photos(count)`

/** Barang aktif di board, urut estimasi selesai terdekat (express & terlambat naik ke atas). */
export async function listQueue(): Promise<QueueItem[]> {
  const { data, error } = await getSupabase()
    .from('order_items')
    .select(QUEUE_SELECT)
    .in('status', [...BOARD_STATUSES])
    .order('created_at')
  if (error) throw toAppError(error)
  const items = (data ?? []) as unknown as QueueItem[]
  return items.sort(
    (a, b) =>
      (a.order.estimated_done_on ?? '9999').localeCompare(b.order.estimated_done_on ?? '9999') ||
      Number(b.order.is_express) - Number(a.order.is_express),
  )
}

/** Ubah status barang. Transisi sah, hak akses, alasan wajib & syarat lunas dicek backend. */
export function setItemStatus(itemId: string, status: ItemStatus, note?: string): Promise<RpcResult<Tables<'order_items'>>> {
  return callRpc<Tables<'order_items'>, 'set_item_status'>('set_item_status', {
    p_item_id: itemId,
    p_status: status,
    p_note: note?.trim() || undefined,
  })
}

/** Dengarkan perubahan order_items (realtime, mengikuti RLS). Mengembalikan fungsi berhenti berlangganan. */
export function subscribeQueue(onChange: () => void): () => void {
  const supabase = getSupabase()
  const channel = supabase
    .channel('queue-order-items')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, onChange)
    .subscribe()
  return () => {
    void supabase.removeChannel(channel)
  }
}
