// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { getDashboard } from '../../api/dashboard'
import { getStoreSettings } from '../../api/orders'
import { periodRange } from '../../features/dashboard/period'
import { todayIn } from '../../lib/date'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('dashboard (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('owner mendapat angka lengkap; kasir ditolak', async () => {
    await signInWithPassword('owner@laundry.local', 'password123')
    const { timezone } = await getStoreSettings()
    const { from, to } = periodRange('month', todayIn(timezone))
    const d = await getDashboard(from, to)

    expect(d).toMatchObject({ from, to, today: to })
    expect(Object.keys(d.queue).sort()).toEqual(['complaint', 'done', 'in_progress', 'qc', 'queued'])
    expect(d.overdue.length).toBeLessThanOrEqual(Math.min(d.overdue_count, 20))
    const f = d.finance
    expect(f.by_method.cash + f.by_method.transfer + f.by_method.qris).toBe(f.cash_in - f.refund)
    expect(d.by_service.every((s) => s.qty > 0 && s.amount >= 0)).toBe(true)

    await signOut()
    await signInWithPassword('kasir@laundry.local', 'password123')
    await expect(getDashboard(from, to)).rejects.toThrow('Anda tidak punya akses untuk aksi ini.')
  })
})
