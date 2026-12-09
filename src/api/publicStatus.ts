import { getSupabase } from '../lib/supabase'
import type { Enums } from '../lib/database.types'
import { toAppError } from './errors'

export interface PublicStatus {
  store_name: string
  store_phone: string | null
  order_number: string
  received_at: string
  estimated_done_on: string | null
  is_cancelled: boolean
  total: number
  paid: number
  balance: number
  items: Array<{
    tag_code: string
    item_type: string
    brand: string | null
    status: Enums<'item_status'>
    services: string[]
  }>
}

/** Halaman status untuk pelanggan (tanpa login). null = token tidak valid. */
export async function getPublicStatus(token: string): Promise<PublicStatus | null> {
  const { data, error } = await getSupabase().rpc('get_public_status', { p_token: token })
  if (error) throw toAppError(error)
  return (data as unknown as PublicStatus | null) ?? null
}
