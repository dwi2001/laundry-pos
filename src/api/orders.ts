import { getSupabase } from '../lib/supabase'
import type { Enums, Json, Tables } from '../lib/database.types'
import { cleanSearchTerm, phoneFragment } from '../lib/search'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

export type PaymentMethod = Enums<'payment_method'>
export type OrderSummary = Tables<'order_summaries'>
type ProfileRef = Pick<Tables<'profiles'>, 'full_name' | 'role'> | null
export type Payment = Tables<'payments'> & { received_by_profile: ProfileRef }
export type StatusLog = Tables<'status_logs'> & { changed_by_profile: ProfileRef }
export type PaymentType = Enums<'payment_type'>
export type ItemStatus = Enums<'item_status'>
export type OrderItem = Tables<'order_items'> & {
  order_item_services: Tables<'order_item_services'>[]
  /** Riwayat status (tercatat otomatis oleh trigger database, tidak bisa diubah dari aplikasi). */
  status_logs: StatusLog[]
}

export interface StoreSettings {
  name: string
  phone: string | null
  address: string | null
  expressSurcharge: number
  timezone: string
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await getSupabase()
    .from('stores')
    .select('name, phone, address, express_surcharge, timezone')
    .single()
  if (error) throw toAppError(error)
  return {
    name: data.name,
    phone: data.phone,
    address: data.address,
    expressSurcharge: Number(data.express_surcharge),
    timezone: data.timezone,
  }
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

// ---------- Daftar & pencarian order ----------
export type OrderFilter = 'all' | 'in_progress' | 'ready' | 'unpaid' | 'picked_up'

export const ORDER_FILTER_LABEL: Record<OrderFilter, string> = {
  all: 'Semua',
  in_progress: 'Diproses',
  ready: 'Siap diambil',
  unpaid: 'Belum lunas',
  picked_up: 'Sudah diambil',
}

/** Cari berdasarkan nomor nota, nama, atau no. HP pelanggan. */
export function buildOrderSearch(term: string): string | null {
  const clean = cleanSearchTerm(term)
  if (!clean) return null
  const parts = [`order_number.ilike."*${clean}*"`, `customer_name.ilike."*${clean}*"`]
  const phone = phoneFragment(clean)
  if (phone) parts.push(`customer_phone.like."*${phone}*"`)
  return parts.join(',')
}

export async function listOrders({ term = '', filter = 'all' as OrderFilter, limit = 30 } = {}): Promise<OrderSummary[]> {
  let query = getSupabase().from('order_summaries').select('*').order('received_at', { ascending: false }).limit(limit)
  const search = buildOrderSearch(term)
  if (search) query = query.or(search)
  if (filter === 'in_progress' || filter === 'ready' || filter === 'picked_up') query = query.eq('order_status', filter)
  if (filter === 'unpaid') query = query.in('payment_status', ['unpaid', 'partial']).is('cancelled_at', null)
  const { data, error } = await query
  if (error) throw toAppError(error)
  return data
}

// ---------- Detail nota ----------
export interface OrderDetail {
  summary: OrderSummary
  notes: string | null
  /** Nama kasir/owner yang menerima & mencatat order. */
  createdBy: string | null
  items: OrderItem[]
  payments: Payment[]
}

export async function getOrderDetail(id: string): Promise<OrderDetail> {
  const supabase = getSupabase()
  const [summary, order, items, payments] = await Promise.all([
    supabase.from('order_summaries').select('*').eq('id', id).maybeSingle(),
    supabase.from('orders').select('notes, created_by_profile:profiles!orders_created_by_fkey(full_name)').eq('id', id).maybeSingle(),
    supabase
      .from('order_items')
      .select(
        `*, order_item_services(*),
         status_logs(*, changed_by_profile:profiles!status_logs_changed_by_fkey(full_name, role))`,
      )
      .eq('order_id', id)
      .order('tag_code')
      .order('created_at', { referencedTable: 'order_item_services' })
      .order('id', { referencedTable: 'status_logs' }),
    supabase
      .from('payments')
      .select('*, received_by_profile:profiles!payments_received_by_fkey(full_name, role)')
      .eq('order_id', id)
      .order('paid_at'),
  ])
  const error = summary.error ?? order.error ?? items.error ?? payments.error
  if (error) throw toAppError(error)
  if (!summary.data) throw new Error('Order tidak ditemukan.')
  return {
    summary: summary.data,
    notes: order.data?.notes ?? null,
    createdBy: order.data?.created_by_profile?.full_name ?? null,
    items: items.data ?? [],
    payments: payments.data ?? [],
  }
}

// ---------- Pembayaran setelah order dibuat ----------
export interface PaymentInput {
  orderId: string
  amount: number
  method: PaymentMethod
  isRefund: boolean
  notes: string | null
}

/** DP tambahan / pelunasan / refund. Tipe, batas nominal & pesan ditentukan RPC add_payment. */
export function addPayment(input: PaymentInput): Promise<RpcResult<OrderSummary>> {
  return callRpc<OrderSummary, 'add_payment'>('add_payment', {
    p_order_id: input.orderId,
    p_amount: input.amount,
    p_method: input.method,
    p_is_refund: input.isRefund,
    p_notes: input.notes ?? undefined,
  })
}
