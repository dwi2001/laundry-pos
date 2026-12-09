// Integration test ke Supabase LOKAL. Jalankan: pnpm test:integration (butuh pnpm db:start + seed).
import { afterAll, describe, expect, it } from 'vitest'
import { signInWithPassword, signOut } from '../../api/auth'
import { searchCustomers } from '../../api/customers'
import { addPayment, createOrder, getOrderDetail, listOrders } from '../../api/orders'
import { listQueue, setItemStatus } from '../../api/queue'
import { listServices } from '../../api/services'

const run = import.meta.env.RUN_INTEGRATION === '1'

describe.skipIf(!run)('antrean (Supabase lokal)', () => {
  afterAll(() => signOut())

  it('order baru muncul di board teknisi; alur status sampai diambil', async () => {
    await signInWithPassword('kasir@laundry.local', 'password123')
    const [services, [customer]] = await Promise.all([listServices(), searchCustomers('Budi')])
    const s01 = services.find((s) => s.code === 'S01')!
    const { data: order } = await createOrder({
      customerId: customer.id, isExpress: true, discount: 0, notes: null, payment: null,
      items: [{ item_type: 'Sneakers', brand: 'Puma', color: '', size: '', initial_condition: 'Lecet', condition_agreed: true,
                services: [{ service_id: s01.id }] }],
    })
    const tag = `${order.order_number}-A`

    await signOut()
    await signInWithPassword('teknisi@laundry.local', 'password123')
    const item = (await listQueue()).find((it) => it.tag_code === tag)!
    expect(item).toMatchObject({
      status: 'queued',
      order: { order_number: order.order_number, is_express: true, customer: { name: customer.name } },
      order_item_services: [{ service_name: s01.name }],
    })

    expect((await setItemStatus(item.id, 'in_progress')).message).toBe(`Barang ${tag} → Dikerjakan.`)
    await expect(setItemStatus(item.id, 'done')).rejects.toThrow(`Status barang ${tag} tidak bisa diubah dari Dikerjakan ke Selesai.`)
    await setItemStatus(item.id, 'qc')
    await setItemStatus(item.id, 'done')
    await expect(setItemStatus(item.id, 'picked_up')).rejects.toThrow('Hanya owner/kasir yang bisa menandai barang diambil.')

    await signOut()
    await signInWithPassword('kasir@laundry.local', 'password123')
    await expect(setItemStatus(item.id, 'picked_up')).rejects.toThrow(/^Order .+ belum lunas \(sisa Rp [\d.]+\)\. Lunasi dulu sebelum barang diambil\.$/)
    await addPayment({ orderId: order.id!, amount: order.total!, method: 'cash', isRefund: false, notes: null })
    expect((await setItemStatus(item.id, 'picked_up')).message).toBe(`Barang ${tag} → Diambil.`)
    expect((await listQueue()).some((it) => it.id === item.id)).toBe(false)

    // Riwayat tercatat lengkap di detail nota: siapa & alasan
    const detail = await getOrderDetail(order.id!)
    const logs = detail.items[0].status_logs
    expect(logs.map((l) => l.to_status)).toEqual(['queued', 'in_progress', 'qc', 'done', 'picked_up'])
    expect(logs.map((l) => l.changed_by_profile?.role)).toEqual(['cashier', 'technician', 'technician', 'technician', 'cashier'])
    expect(detail.items[0].picked_up_at).not.toBeNull()
    expect(detail.payments[0].received_by_profile?.role).toBe('cashier')
    expect(detail.createdBy).toBeTruthy()
    expect((await listOrders({ filter: 'picked_up' })).some((o) => o.id === order.id)).toBe(true)
  })
})
