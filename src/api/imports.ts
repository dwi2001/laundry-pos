import type { Json } from '../lib/database.types'
import type { ItemStatus } from './orders'
import type { ServiceCategory } from './services'
import { callRpc } from './rpc'

export interface CustomerRow {
  name: string
  phone: string
  address: string
  notes: string
}

export interface ServiceRow {
  code: string
  name: string
  category: ServiceCategory
  price: number
  estimated_days: number
  is_active: boolean
  description: string
}

export interface ImportOrderItem {
  tag_code: string
  item_type: string
  brand: string
  color: string
  size: string
  initial_condition: string
  status: ItemStatus
  estimated_done_on: string | null
  done_on: string | null
  picked_up_on: string | null
  services: { code: string; price: number | null; express: boolean }[]
}

export interface ImportOrder {
  order_number: string
  received_on: string
  customer: { name: string; phone: string }
  discount: number
  paid: number
  notes: string
  items: ImportOrderItem[]
}

/** Import data dari spreadsheet (owner). Atomik per panggilan: satu baris ditolak backend → tidak ada yang tersimpan. */
export const importCustomers = (rows: CustomerRow[]) =>
  callRpc<{ inserted: number; skipped: number }, 'import_customers'>('import_customers', { p_rows: rows as unknown as Json })

export const importServices = (rows: ServiceRow[]) =>
  callRpc<{ inserted: number; updated: number }, 'import_services'>('import_services', { p_rows: rows as unknown as Json })

export const importOrders = (orders: ImportOrder[]) =>
  callRpc<{ inserted: number; items: number; skipped: number; customers_created: number }, 'import_orders'>('import_orders', {
    p_orders: orders as unknown as Json,
  })
