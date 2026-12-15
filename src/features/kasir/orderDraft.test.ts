import { describe, expect, it } from 'vitest'
import type { Customer } from '../../api/customers'
import type { Service } from '../../api/services'
import { emptyDraft, firstItemWithError, guessCategory, matchDraftPhotos, parseAmount, quoteDraft, toNewOrder, validateDraft, type OrderDraft } from './orderDraft'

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

  it('payload RPC (tipe DP/pelunasan ditentukan backend)', () => {
    const d = { ...filled(), payAmount: '50.000', payMethod: 'qris' as const, notes: '  ' }
    const order = toNewOrder(d)
    expect(order).toMatchObject({
      customerId: 'c1',
      discount: 0,
      notes: null,
      payment: { method: 'qris', amount: 50000 },
    })
    expect(order.items[0]).toMatchObject({
      item_type: 'Sneakers',
      services: [{ service_id: 's02' }, { service_id: 't03' }],
    })
  })

  it('tanpa bayar → payment null', () => {
    expect(toNewOrder(filled()).payment).toBeNull()
  })

  it('tebak kategori dari jenis barang', () => {
    expect(guessCategory('Tas Ransel')).toBe('bag')
    expect(guessCategory('backpack eiger')).toBe('bag')
    expect(guessCategory('Topi')).toBe('other')
    expect(guessCategory('Sneakers')).toBe('shoe')
    expect(guessCategory('')).toBe('shoe')
    expect(guessCategory('Sepatu Tasman')).toBe('shoe') // "tas" harus kata utuh
  })

  it('barang pertama yang error', () => {
    expect(firstItemWithError({ customer: 'x', 'items.2.services': 'x', 'items.1.item_type': 'x' })).toBe(1)
    expect(firstItemWithError({ discount: 'x' })).toBeNull()
  })
})

describe('matchDraftPhotos', () => {
  const photo = (key: string) => ({ key, blob: new Blob(), ext: 'jpg' as const, url: '' })
  it('memasangkan foto ke barang lewat huruf tag, barang tanpa foto dilewati', () => {
    const saved = [{ tag_code: 'LS-1-B', id: 'b' }, { tag_code: 'LS-1-A', id: 'a' }, { tag_code: 'LS-1-C', id: 'c' }]
    const result = matchDraftPhotos([{ photos: [photo('1'), photo('2')] }, { photos: [] }, { photos: [photo('3')] }], saved)
    expect(result.map((r) => [r.letter, r.item?.id, r.photos.length])).toEqual([['A', 'a', 2], ['C', 'c', 1]])
  })
})
