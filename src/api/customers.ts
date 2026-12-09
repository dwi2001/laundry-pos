import { getSupabase } from '../lib/supabase'
import type { Tables } from '../lib/database.types'
import { normalizePhone } from '../lib/phone'
import { toAppError } from './errors'

export type Customer = Tables<'customers'>

export interface CustomerInput {
  name: string
  phone: string
  address: string | null
  notes: string | null
}

const DUPLICATE = { duplicate: 'No. HP ini sudah terdaftar untuk pelanggan lain.' }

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

function clean(input: CustomerInput): CustomerInput {
  return {
    name: input.name.trim(),
    phone: normalizePhone(input.phone),
    address: input.address?.trim() || null,
    notes: input.notes?.trim() || null,
  }
}

export async function createCustomer(input: CustomerInput): Promise<Customer> {
  const { data, error } = await getSupabase().from('customers').insert(clean(input)).select().single()
  if (error) throw toAppError(error, DUPLICATE)
  return data
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<Customer> {
  const { data, error } = await getSupabase().from('customers').update(clean(input)).eq('id', id).select().single()
  if (error) throw toAppError(error, DUPLICATE)
  return data
}
