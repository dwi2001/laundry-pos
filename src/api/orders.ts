import { getSupabase } from '../lib/supabase'
import type { Enums, Json, Tables } from '../lib/database.types'
import { toAppError } from './errors'

export type PaymentMethod = Enums<'payment_method'>
export type OrderSummary = Tables<'order_summaries'>

export const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
}

export interface StoreSettings {
  expressSurcharge: number
  timezone: string
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await getSupabase().from('stores').select('express_surcharge, timezone').single()
  if (error) throw toAppError(error)
  return { expressSurcharge: Number(data.express_surcharge), timezone: data.timezone }
}

export interface NewOrderItem {
  item_type: string
  brand: string
  color: string
  size: string
  initial_condition: string
  condition_agreed: boolean
  services: { service_id: string }[]
}

export interface NewOrder {
  customerId: string
  items: NewOrderItem[]
  isExpress: boolean
  discount: number
  notes: string | null
  payment: { type: 'dp' | 'settlement'; method: PaymentMethod; amount: number } | null
}

const RPC_ERRORS: Array<[RegExp, string]> = [
  [/Diskon .* melebihi subtotal/i, 'Diskon melebihi subtotal.'],
  [/tidak ditemukan atau nonaktif/i, 'Ada layanan yang baru saja dinonaktifkan. Muat ulang halaman lalu pilih lagi.'],
  [/belum punya layanan/i, 'Setiap barang wajib punya minimal 1 layanan.'],
]

/** Simpan order lewat RPC create_order (1 transaksi: order + barang + layanan + DP). */
export async function createOrder(input: NewOrder): Promise<OrderSummary> {
  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('create_order', {
    p_customer_id: input.customerId,
    p_items: input.items as unknown as Json,
    p_is_express: input.isExpress,
    p_discount: input.discount,
    p_notes: input.notes ?? undefined,
    p_payment: (input.payment ?? undefined) as Json | undefined,
  })
  if (error) {
    const known = RPC_ERRORS.find(([re]) => re.test(error.message))
    throw known ? new Error(known[1]) : toAppError(error)
  }
  return getOrderSummary(data.id)
}

export async function getOrderSummary(id: string): Promise<OrderSummary> {
  const { data, error } = await getSupabase().from('order_summaries').select('*').eq('id', id).single()
  if (error) throw toAppError(error)
  return data
}
