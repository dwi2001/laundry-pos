import { describe, expect, it } from 'vitest'
import type { Customer } from '../../api/customers'
import type { Service } from '../../api/services'
import { emptyDraft, parseAmount, quoteDraft, toNewOrder, validateDraft, type OrderDraft } from './orderDraft'

const svc = (id: string, price: number, days: number) =>
  ({ id, price, estimated_days: days, is_active: true }) as Service
const services = new Map([svc('s02', 55000, 3), svc('t03', 60000, 3)].map((s) => [s.id, s]))
const customer = { id: 'c1', name: 'Budi' } as Customer

function filled(): OrderDraft {
  const d = emptyDraft()
  d.customer = customer
  d.items[0] = { ...d.items[0], item_type: ' Sneakers ', brand: 'Nike', condition_agreed: true, serviceIds: ['s02', 't03'] }
  return d
}

describe('orderDraft', () => {
  it('parseAmount menerima format Rupiah', () => {
    expect(parseAmount('50.000')).toBe(50000)
    expect(parseAmount('Rp 1.250.000')).toBe(1250000)
    expect(parseAmount('')).toBe(0)
    expect(parseAmount('abc')).toBeNaN()
  })

  it('draft kosong: pelanggan, jenis barang, layanan, persetujuan kondisi wajib', () => {
    const d = emptyDraft()
    const errors = validateDraft(d, quoteDraft(d, services, 0.5))
    expect(Object.keys(errors).sort()).toEqual(
      ['customer', 'items.0.condition_agreed', 'items.0.item_type', 'items.0.services'].sort(),
    )
  })

  it('diskon & pembayaran tidak boleh melebihi', () => {
    const d = { ...filled(), discount: '200.000', payAmount: '999.999' }
    const errors = validateDraft(d, quoteDraft(d, services, 0.5))
    expect(errors.discount).toBe('Diskon melebihi subtotal')
    expect(errors.payAmount).toBe('Pembayaran melebihi total')
  })

  it('payload RPC: DP sebagian → type dp', () => {
    const d = { ...filled(), payAmount: '50.000', payMethod: 'qris' as const, notes: '  ' }
    const order = toNewOrder(d, quoteDraft(d, services, 0.5))
    expect(order).toMatchObject({
      customerId: 'c1',
      discount: 0,
      notes: null,
      payment: { type: 'dp', method: 'qris', amount: 50000 },
    })
    expect(order.items[0]).toMatchObject({
      item_type: 'Sneakers',
      services: [{ service_id: 's02' }, { service_id: 't03' }],
    })
  })

  it('bayar penuh → settlement; tanpa bayar → payment null', () => {
    const full = { ...filled(), payAmount: '115.000' }
    expect(toNewOrder(full, quoteDraft(full, services, 0.5)).payment?.type).toBe('settlement')
    const none = filled()
    expect(toNewOrder(none, quoteDraft(none, services, 0.5)).payment).toBeNull()
  })
})
