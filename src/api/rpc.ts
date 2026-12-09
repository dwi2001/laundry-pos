import { getSupabase } from '../lib/supabase'
import type { Database } from '../lib/database.types'
import { toAppError } from './errors'

type Functions = Database['public']['Functions']
export type RpcName = keyof Functions

/** Bentuk respons RPC tulis: pesan dari backend + baris yang tersimpan. */
export interface RpcResult<T> {
  message: string
  data: T
}

/** Panggil RPC tulis. Gagal → Error berisi pesan backend; berhasil → { message, data }. */
export async function callRpc<T, F extends RpcName = RpcName>(fn: F, args: Functions[F]['Args']): Promise<RpcResult<T>> {
  const { data, error } = await getSupabase().rpc(fn, args as never)
  if (error) throw toAppError(error)
  const result = data as unknown as Partial<RpcResult<T>> | null
  if (!result || typeof result.message !== 'string') throw new Error('Respons server tidak dikenali.')
  return result as RpcResult<T>
}
