// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from './auth'
import { searchCustomers } from './customers'
import { createOrder, getStoreSettings } from './orders'
import { listServices } from './services'
import { quoteOrder } from '../lib/pricing'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('order (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('kasir: total & estimasi di klien sama dengan hasil create_order', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const [services, settings, [customer]] = await Promise.all([listServices(), getStoreSettings(), searchCustomers('Budi')])
    const byCode = (code: string) => services.find((s) => s.code === code)!
    const items = [[byCode('S02'), byCode('S04')], [byCode('T03')]]

    for (const isExpress of [false, true]) {
      const quote = quoteOrder(items, { isExpress, expressRate: settings.expressSurcharge, discount: 5000 })
      const { message, data: order } = await createOrder({
        customerId: customer.id,
        isExpress,
        discount: 5000,
        notes: null,
        items: items.map((svcs, i) => ({
          item_type: i === 0 ? 'Sneakers' : 'Tas Ransel',
          brand: '', color: '', size: '', initial_condition: '', condition_agreed: true,
          services: svcs.map((s) => ({ service_id: s.id })),
        })),
        payment: { method: 'cash', amount: 50000 },
      })
      expect(message).toBe(`Order ${order.order_number} berhasil disimpan.`)
      expect(order.subtotal).toBe(quote.subtotal)
      expect(order.total).toBe(quote.total)
      expect(order.paid).toBe(50000)
      expect(order.balance).toBe(quote.total - 50000)
      expect(order.payment_status).toBe('partial')
      expect(order.items_total).toBe(2)
      const received = new Date(order.received_at!)
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(received)
      const expected = new Date(`${day}T00:00:00Z`)
      expected.setUTCDate(expected.getUTCDate() + quote.maxDays)
      expect(order.estimated_done_on).toBe(expected.toISOString().slice(0, 10))
    }
  })

  it('pesan error dari backend diteruskan apa adanya', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const [services, [customer]] = await Promise.all([listServices(), searchCustomers('Budi')])
    await expect(
      createOrder({
        customerId: customer.id, isExpress: false, discount: 99_999_999, notes: null, payment: null,
        items: [{ item_type: 'X', brand: '', color: '', size: '', initial_condition: '', condition_agreed: true,
                  services: [{ service_id: services[0].id }] }],
      }),
    ).rejects.toThrow(/^Diskon \(Rp 99\.999\.999\) melebihi subtotal \(Rp [\d.]+\)\.$/)
  })

  it('teknisi tidak bisa membuat order', async () => {
    await signInWithPassword('teknisi@laundry.local', 'password123')
    const [services, [customer]] = await Promise.all([listServices(), searchCustomers('Budi')])
    await expect(
      createOrder({
        customerId: customer.id, isExpress: false, discount: 0, notes: null, payment: null,
        items: [{ item_type: 'X', brand: '', color: '', size: '', initial_condition: '', condition_agreed: true,
                  services: [{ service_id: services[0].id }] }],
      }),
    ).rejects.toThrow('Anda tidak punya akses untuk aksi ini.')
  })
})
