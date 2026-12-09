import { getSupabase } from '../lib/supabase'
import type { Enums, Tables } from '../lib/database.types'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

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

export async function listServices({ includeInactive = false } = {}): Promise<Service[]> {
  let query = getSupabase().from('services').select('*').order('sort_order').order('name')
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw toAppError(error)
  return data
}

/** Tambah (tanpa id) atau ubah layanan. Hak akses (owner), validasi & pesan ada di RPC save_service. */
export function saveService(input: ServiceInput, id?: string): Promise<RpcResult<Service>> {
  return callRpc<Service, 'save_service'>('save_service', {
    p_id: id,
    p_code: input.code,
    p_name: input.name,
    p_category: input.category,
    p_price: input.price,
    p_estimated_days: input.estimated_days,
    p_description: input.description ?? undefined,
    p_is_active: input.is_active,
  })
}
