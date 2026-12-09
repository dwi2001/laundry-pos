// State form order (tanpa React) supaya validasi & payload RPC bisa dites.
import type { Customer } from '../../api/customers'
import type { NewOrder, PaymentMethod } from '../../api/orders'
import type { Service } from '../../api/services'
import { quoteOrder, type OrderQuote } from '../../lib/pricing'

/** Saran isian 'Jenis barang' (bebas ketik). */
export const ITEM_TYPES = ['Sneakers', 'Sepatu Kulit', 'Sepatu Kanvas', 'Boots', 'Sandal', 'Tas Ransel', 'Tas Kulit', 'Tas Selempang', 'Tas Kanvas', 'Topi']

export interface DraftItem {
  key: string
  item_type: string
  brand: string
  color: string
  size: string
  initial_condition: string
  condition_agreed: boolean
  serviceIds: string[]
}

export interface OrderDraft {
  customer: Customer | null
  items: DraftItem[]
  isExpress: boolean
  discount: string
  notes: string
  payAmount: string
  payMethod: PaymentMethod
}

let seq = 0
export function newItem(): DraftItem {
  seq += 1
  return {
    key: `item-${Date.now()}-${seq}`,
    item_type: '',
    brand: '',
    color: '',
    size: '',
    initial_condition: '',
    condition_agreed: false,
    serviceIds: [],
  }
}

export function emptyDraft(): OrderDraft {
  return {
    customer: null,
    items: [newItem()],
    isExpress: false,
    discount: '',
    notes: '',
    payAmount: '',
    payMethod: 'cash',
  }
}

/** "50.000" / "50000" / "Rp 50.000" → 50000; kosong → 0; tidak valid → NaN */
export function parseAmount(value: string): number {
  const digits = value.replace(/[^\d]/g, '')
  if (!value.trim()) return 0
  return digits ? Number(digits) : Number.NaN
}

export function quoteDraft(draft: OrderDraft, services: Map<string, Service>, expressRate: number): OrderQuote {
  const items = draft.items.map((it) =>
    it.serviceIds.map((id) => services.get(id)).filter((s): s is Service => !!s),
  )
  return quoteOrder(items, { isExpress: draft.isExpress, expressRate, discount: parseAmount(draft.discount) })
}

export type DraftErrors = Partial<Record<string, string>>

export function validateDraft(draft: OrderDraft, quote: OrderQuote): DraftErrors {
  const errors: DraftErrors = {}
  if (!draft.customer) errors.customer = 'Pilih atau tambah pelanggan dulu'
  draft.items.forEach((it, i) => {
    if (!it.item_type.trim()) errors[`items.${i}.item_type`] = 'Jenis barang wajib diisi'
    if (it.serviceIds.length === 0) errors[`items.${i}.services`] = 'Pilih minimal 1 layanan'
    if (!it.condition_agreed) errors[`items.${i}.condition_agreed`] = 'Kondisi awal harus disetujui pelanggan'
  })
  const discount = parseAmount(draft.discount)
  if (Number.isNaN(discount)) errors.discount = 'Diskon tidak valid'
  else if (discount > quote.subtotal) errors.discount = 'Diskon melebihi subtotal'
  const pay = parseAmount(draft.payAmount)
  if (Number.isNaN(pay)) errors.payAmount = 'Nominal tidak valid'
  else if (pay > quote.total) errors.payAmount = 'Pembayaran melebihi total'
  return errors
}

export function toNewOrder(draft: OrderDraft, quote: OrderQuote): NewOrder {
  if (!draft.customer) throw new Error('Pelanggan belum dipilih')
  const pay = parseAmount(draft.payAmount)
  return {
    customerId: draft.customer.id,
    isExpress: draft.isExpress,
    discount: parseAmount(draft.discount),
    notes: draft.notes.trim() || null,
    items: draft.items.map((it) => ({
      item_type: it.item_type.trim(),
      brand: it.brand.trim(),
      color: it.color.trim(),
      size: it.size.trim(),
      initial_condition: it.initial_condition.trim(),
      condition_agreed: it.condition_agreed,
      services: it.serviceIds.map((service_id) => ({ service_id })),
    })),
    payment:
      pay > 0
        ? { type: pay >= quote.total ? 'settlement' : 'dp', method: draft.payMethod, amount: pay }
        : null,
  }
}
