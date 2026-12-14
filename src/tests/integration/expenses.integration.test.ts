// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { deleteExpense, listExpenses, saveExpense } from '../../api/expenses'
import { getStoreSettings } from '../../api/orders'
import { todayIn } from '../../lib/date'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('pengeluaran (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('kasir mencatat & hanya melihat miliknya; owner mengubah & menghapus', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const today = todayIn((await getStoreSettings()).timezone)
    const { message, data } = await saveExpense({ category: 'material', amount: 12500, spent_on: today, description: 'Sikat' })
    expect(message).toBe('Pengeluaran Rp 12.500 (Bahan) berhasil dicatat.')
    const mine = await listExpenses(today, today)
    expect(mine.find((e) => e.id === data.id)).toMatchObject({ amount: 12500, created_by_profile: { full_name: 'Kasir' } })
    await expect(saveExpense({ category: 'material', amount: 1, spent_on: today, description: null }, data.id)).rejects.toThrow(
      'Hanya owner yang bisa mengubah pengeluaran.',
    )

    await signOut()
    await signInWithPassword('owner@laundry.local', 'password123')
    expect((await saveExpense({ category: 'equipment', amount: 15000, spent_on: today, description: 'Sikat' }, data.id)).message).toBe(
      'Pengeluaran Rp 15.000 (Peralatan) berhasil diperbarui.',
    )
    expect((await deleteExpense(data.id)).message).toBe('Pengeluaran Rp 15.000 (Peralatan) dihapus.')
    expect((await listExpenses(today, today)).some((e) => e.id === data.id)).toBe(false)
  })
})
