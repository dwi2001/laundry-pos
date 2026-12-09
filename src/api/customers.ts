import { getSupabase } from '../lib/supabase'
import type { Tables } from '../lib/database.types'
import { normalizePhone } from '../lib/phone'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

export type Customer = Tables<'customers'>

export interface CustomerInput {
  name: string
  phone: string
  address: string | null
  notes: string | null
}

/**
 * Bangun filter pencarian PostgREST: nama (ilike) atau no. HP (dinormalisasi ke 62…).
 * Karakter yang punya arti khusus di sintaks `or=(…)` dibuang.
 */
export function buildCustomerSearch(term: string): string | null {
  const clean = term.replace(/[,()*%\\:"]/g, ' ').trim()
  if (!clean) return null
  const parts = [`name.ilike."*${clean}*"`]
  const digits = clean.replace(/\D/g, '')
  if (digits.length >= 3) {
    const phone = digits.startsWith('0') || digits.startsWith('62') ? normalizePhone(digits) : digits
    parts.push(`phone.like."*${phone}*"`)
  }
  return parts.join(',')
}

export async function searchCustomers(term: string, limit = 30): Promise<Customer[]> {
  let query = getSupabase().from('customers').select('*').order('name').limit(limit)
  const filter = buildCustomerSearch(term)
  if (filter) query = query.or(filter)
  const { data, error } = await query
  if (error) throw toAppError(error)
  return data
}

/** Tambah (tanpa id) atau ubah pelanggan. Validasi, normalisasi no. HP & pesan ada di RPC save_customer. */
export function saveCustomer(input: CustomerInput, id?: string): Promise<RpcResult<Customer>> {
  return callRpc<Customer, 'save_customer'>('save_customer', {
    p_id: id,
    p_name: input.name,
    p_phone: input.phone,
    p_address: input.address ?? undefined,
    p_notes: input.notes ?? undefined,
  })
}
