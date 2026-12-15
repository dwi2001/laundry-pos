// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { getStoreSettings, updateStoreSettings } from '../../api/store'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('pengaturan toko (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('owner menyimpan pengaturan & template; kasir ditolak', async () => {
    await signInWithPassword('owner@laundry.local', 'password123')
    const original = await getStoreSettings()
    try {
      const { message } = await updateStoreSettings({
        ...original,
        paymentInfo: 'BCA 123',
        receiptFooter: 'Komplain maks. 3 hari',
        waTemplates: { ready: 'Halo {pelanggan}', reminder: '' },
      })
      expect(message).toBe('Pengaturan toko tersimpan.')
      expect(await getStoreSettings()).toMatchObject({
        paymentInfo: 'BCA 123',
        receiptFooter: 'Komplain maks. 3 hari',
        waTemplates: { ready: 'Halo {pelanggan}' },
      })

      await signOut()
      await signInWithPassword('kasir@laundry.local', 'password123')
      await expect(updateStoreSettings(original)).rejects.toThrow('Anda tidak punya akses untuk aksi ini.')
    } finally {
      await signOut()
      await signInWithPassword('owner@laundry.local', 'password123')
      await updateStoreSettings(original)
    }
  })
})
