// State form order (tanpa React) supaya validasi & payload RPC bisa dites.
import type { Customer } from '../../api/customers'
import type { NewOrder, PaymentMethod } from '../../api/orders'
import type { Service, ServiceCategory } from '../../api/services'
import { parseAmount } from '../../lib/format'
import { quoteOrder, type OrderQuote } from '../../lib/pricing'

export { parseAmount }

/** Saran isian 'Jenis barang' (bebas ketik). */
export const ITEM_TYPES = ['Sneakers', 'Sepatu Kulit', 'Sepatu Kanvas', 'Boots', 'Sandal', 'Tas Ransel', 'Tas Kulit', 'Tas Selempang', 'Tas Kanvas', 'Topi']

/** Tebak kategori layanan dari jenis barang, untuk tab default di pilihan layanan. */
export function guessCategory(itemType: string): ServiceCategory {
  if (/\b(tas|bag|ransel|backpack|dompet|koper|pouch|tote|totebag)\b/i.test(itemType)) return 'bag'
  if (/\b(topi|cap|hat|helm)\b/i.test(itemType)) return 'other'
  return 'shoe'
}

/** Nama huruf barang: 0 → A, 1 → B, … */
export const itemLetter = (index: number) => String.fromCharCode(65 + index)

/** Foto kondisi awal yang sudah dikompres di HP; diupload setelah order tersimpan. */
export interface DraftPhoto {
  key: string
  blob: Blob
  ext: 'webp' | 'jpg'
  /** Object URL untuk thumbnail (revoke saat dihapus / selesai). */
  url: string
}

export interface DraftItem {
  key: string
  item_type: string
  brand: string
  color: string
  size: string
  initial_condition: string
  condition_agreed: boolean
  serviceIds: string[]
  photos: DraftPhoto[]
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
    photos: [],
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

export function toNewOrder(draft: OrderDraft): NewOrder {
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
    payment: pay > 0 ? { method: draft.payMethod, amount: pay } : null,
  }
}

/** Indeks barang pertama yang punya error (untuk dibuka otomatis saat simpan gagal). */
export function firstItemWithError(errors: DraftErrors): number | null {
  const indexes = Object.keys(errors)
    .map((k) => /^items\.(\d+)\./.exec(k)?.[1])
    .filter((x): x is string => x !== undefined)
    .map(Number)
  return indexes.length ? Math.min(...indexes) : null
}

/** Pasangkan foto draft ke barang hasil simpan lewat huruf tag (…-A, …-B). */
export function matchDraftPhotos<T extends { tag_code: string }>(
  draftItems: Pick<DraftItem, 'photos'>[],
  savedItems: T[],
): Array<{ letter: string; item: T | undefined; photos: DraftPhoto[] }> {
  return draftItems
    .map((d, i) => {
      const letter = itemLetter(i)
      return { letter, item: savedItems.find((s) => s.tag_code.endsWith(`-${letter}`)), photos: d.photos }
    })
    .filter((m) => m.photos.length > 0)
}
