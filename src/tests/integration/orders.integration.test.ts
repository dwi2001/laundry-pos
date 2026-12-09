// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { searchCustomers } from '../../api/customers'
import { addPayment, createOrder, getOrderDetail, getStoreSettings, listOrders } from '../../api/orders'
import { getPublicStatus } from '../../api/publicStatus'
import { listServices } from '../../api/services'
import { quoteOrder } from '../../lib/pricing'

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

  it('kasir: daftar, detail, pembayaran sampai lunas; status publik tanpa login', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const [services, [customer]] = await Promise.all([listServices(), searchCustomers('Sinta')])
    const s01 = services.find((s) => s.code === 'S01')!
    const { data: order } = await createOrder({
      customerId: customer.id, isExpress: false, discount: 0, notes: 'Tali diganti', payment: null,
      items: [{ item_type: 'Sneakers', brand: 'Adidas', color: '', size: '', initial_condition: '', condition_agreed: true,
                services: [{ service_id: s01.id }] }],
    })

    expect((await listOrders({ term: order.order_number! })).map((o) => o.id)).toEqual([order.id])
    expect((await listOrders({ term: 'sinta', filter: 'unpaid' })).map((o) => o.id)).toContain(order.id)

    const detail = await getOrderDetail(order.id!)
    expect(detail.notes).toBe('Tali diganti')
    expect(detail.items[0].order_item_services.map((x) => x.service_name)).toEqual([s01.name])

    const dp = await addPayment({ orderId: order.id!, amount: 10000, method: 'cash', isRefund: false, notes: null })
    expect(dp.message).toBe(`Pembayaran Rp 10.000 berhasil dicatat. Sisa tagihan Rp ${(s01.price - 10000).toLocaleString('id-ID')}.`)
    const settle = await addPayment({ orderId: order.id!, amount: dp.data.balance!, method: 'qris', isRefund: false, notes: null })
    expect(settle.message).toBe(`Pelunasan Rp ${(s01.price - 10000).toLocaleString('id-ID')} berhasil dicatat. Order ${order.order_number} sudah lunas.`)
    expect(settle.data.payment_status).toBe('paid')
    await expect(
      addPayment({ orderId: order.id!, amount: 1000, method: 'cash', isRefund: true, notes: 'x' }),
    ).rejects.toThrow('Refund hanya bisa dilakukan owner.')
    expect((await getOrderDetail(order.id!)).payments.map((p) => p.type)).toEqual(['dp', 'settlement'])

    await signOut()
    const pub = await getPublicStatus(order.public_token!)
    expect(pub).toMatchObject({ order_number: order.order_number, balance: 0, items: [{ item_type: 'Sneakers' }] })
    expect(JSON.stringify(pub)).not.toContain(customer.phone)
    expect(await getPublicStatus('token-yang-tidak-ada-123')).toBeNull()
  })
})
