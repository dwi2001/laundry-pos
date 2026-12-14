import { getSupabase } from '../lib/supabase'
import type { Enums, Tables } from '../lib/database.types'
import { toAppError } from './errors'
import { callRpc, type RpcResult } from './rpc'

export type ExpenseCategory = Enums<'expense_category'>
export type Expense = Tables<'expenses'> & {
  created_by_profile: Pick<Tables<'profiles'>, 'full_name'> | null
}

export interface ExpenseInput {
  category: ExpenseCategory
  amount: number
  spent_on: string
  description: string | null
}

/**
 * Pengeluaran di rentang tanggal [from, to] (YYYY-MM-DD), terbaru di atas.
 * RLS: owner melihat semua, kasir hanya catatannya sendiri.
 */
export async function listExpenses(from: string, to: string): Promise<Expense[]> {
  const { data, error } = await getSupabase()
    .from('expenses')
    .select('*, created_by_profile:profiles!expenses_created_by_fkey(full_name)')
    .gte('spent_on', from)
    .lte('spent_on', to)
    .order('spent_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw toAppError(error)
  return data
}

/** Catat (tanpa id) atau ubah (owner). Validasi, hak akses & pesan ada di RPC save_expense. */
export function saveExpense(input: ExpenseInput, id?: string): Promise<RpcResult<Tables<'expenses'>>> {
  return callRpc<Tables<'expenses'>, 'save_expense'>('save_expense', {
    p_id: id,
    p_category: input.category,
    p_amount: input.amount,
    p_spent_on: input.spent_on,
    p_description: input.description ?? undefined,
  })
}

/** Hapus pengeluaran (owner). */
export function deleteExpense(id: string): Promise<RpcResult<Tables<'expenses'>>> {
  return callRpc<Tables<'expenses'>, 'delete_expense'>('delete_expense', { p_id: id })
}
