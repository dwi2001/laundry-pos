import { getSupabase } from '../lib/supabase'
import type { Enums, Tables } from '../lib/database.types'
import { toAppError } from './errors'

export type Service = Tables<'services'>
export type ServiceCategory = Enums<'service_category'>

export const CATEGORY_LABEL: Record<ServiceCategory, string> = {
  shoe: 'Sepatu',
  bag: 'Tas',
  other: 'Lainnya',
}

export interface ServiceInput {
  code: string
  name: string
  category: ServiceCategory
  price: number
  estimated_days: number
  description: string | null
  is_active: boolean
}

const DUPLICATE = { duplicate: 'Kode layanan sudah dipakai.' }

export async function listServices({ includeInactive = false } = {}): Promise<Service[]> {
  let query = getSupabase().from('services').select('*').order('sort_order').order('name')
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw toAppError(error)
  return data
}

export async function createService(input: ServiceInput): Promise<Service> {
  const { data, error } = await getSupabase().from('services').insert(input).select().single()
  if (error) throw toAppError(error, DUPLICATE)
  return data
}

export async function updateService(id: string, input: ServiceInput): Promise<Service> {
  const { data, error } = await getSupabase().from('services').update(input).eq('id', id).select().single()
  if (error) throw toAppError(error, DUPLICATE)
  return data
}
