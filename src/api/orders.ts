import { getSupabase } from '../lib/supabase'
import type { Enums, Json, Tables } from '../lib/database.types'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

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
  /** Tipe (DP / pelunasan) ditentukan backend dari nominal vs total. */
  payment: { method: PaymentMethod; amount: number } | null
}

/** Simpan order lewat RPC create_order (1 transaksi). Validasi & pesan ada di backend. */
export function createOrder(input: NewOrder): Promise<RpcResult<OrderSummary>> {
  return callRpc<OrderSummary, 'create_order'>('create_order', {
    p_customer_id: input.customerId,
    p_items: input.items as unknown as Json,
    p_is_express: input.isExpress,
    p_discount: input.discount,
    p_notes: input.notes ?? undefined,
    p_payment: (input.payment ?? undefined) as Json | undefined,
  })
}
