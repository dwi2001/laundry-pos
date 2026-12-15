// Layout cetak thermal 58mm: nota pelanggan & tag per barang.
import type { OrderDetail, StoreSettings } from '../../../api/orders'
import { printDoc, type PrintLine } from '../../../lib/escpos'
import { formatDate, formatDateTime, formatPhone, formatRupiah } from '../../../lib/format'
import { statusUrl } from '../receipt'

type Store = Pick<StoreSettings, 'name' | 'phone' | 'address' | 'timezone'> & Partial<Pick<StoreSettings, 'paymentInfo' | 'receiptFooter'>>

const describeItem = (i: OrderDetail['items'][number]) =>
  [i.item_type, i.brand, i.color, i.size].filter(Boolean).join(' ')

export function buildThermalReceipt(
  { summary: o, items, notes, createdBy }: OrderDetail,
  store: Store,
  origin: string,
  cols = 32,
): PrintLine[] {
  const { text, rows, rule } = printDoc(cols)
  const lines: PrintLine[] = [
    ...text(store.name, { align: 'center', bold: true, big: store.name.length <= cols / 2 }),
    ...(store.address ? text(store.address, { align: 'center' }) : []),
    ...(store.phone ? text(`WA ${formatPhone(store.phone)}`, { align: 'center' }) : []),
    rule(),
    ...rows('Nota', o.order_number ?? '-', true),
    ...rows('Tanggal', formatDateTime(o.received_at, store.timezone)),
    ...rows('Pelanggan', o.customer_name ?? '-'),
    ...(createdBy ? rows('Kasir', createdBy) : []),
    rule(),
  ]

  for (const item of items) {
    const code = item.tag_code.split('-').pop()
    const cancelled = item.status === 'cancelled'
    lines.push(...text(`${code}. ${describeItem(item)}${cancelled ? ' (BATAL)' : ''}`, { bold: true }))
    for (const s of item.order_item_services) {
      lines.push(...rows(`  ${s.service_name}`, cancelled ? '-' : formatRupiah(s.line_total)))
    }
  }

  const paidOff = (o.balance ?? 0) <= 0
  lines.push(
    rule(),
    ...rows('Subtotal', formatRupiah(o.subtotal)),
    ...(o.discount ? rows('Diskon', `-${formatRupiah(o.discount)}`) : []),
    ...rows('TOTAL', formatRupiah(o.total), true),
    ...rows('Dibayar', formatRupiah(o.paid)),
    ...(paidOff ? text('LUNAS', { align: 'center', bold: true, big: true }) : rows('SISA', formatRupiah(o.balance), true)),
    rule(),
    ...text(`Estimasi selesai: ${formatDate(o.estimated_done_on)}${o.is_express ? ' (EXPRESS)' : ''}`),
    ...(notes ? text(`Catatan: ${notes}`) : []),
    ...(!paidOff && store.paymentInfo ? text(`Pembayaran: ${store.paymentInfo}`) : []),
  )

  if (o.public_token) {
    const url = statusUrl(origin, o.public_token)
    lines.push({ kind: 'feed', lines: 1 }, ...text('Cek status pesanan:', { align: 'center' }), { kind: 'qr', data: url }, ...text(url, { align: 'center' }))
  }
  lines.push(
    { kind: 'feed', lines: 1 },
    ...text('Terima kasih', { align: 'center', bold: true }),
    ...(store.receiptFooter ? text(store.receiptFooter, { align: 'center' }) : []),
    { kind: 'feed', lines: 3 },
    { kind: 'cut' },
  )
  return lines
}

/** Satu tag per barang (yang tidak batal), untuk ditempel/diikat ke barang. */
export function buildItemTags({ summary: o, items }: OrderDetail, store: Pick<StoreSettings, 'timezone'>, cols = 32): PrintLine[] {
  const { text, rows, rule } = printDoc(cols)
  return items
    .filter((i) => i.status !== 'cancelled')
    .flatMap((item): PrintLine[] => [
      ...text(item.tag_code, { align: 'center', bold: true, big: item.tag_code.length <= cols / 2 }),
      ...(o.is_express ? text('*** EXPRESS ***', { align: 'center', bold: true }) : []),
      ...text(o.customer_name ?? '-', { align: 'center', bold: true }),
      ...text(describeItem(item), { align: 'center' }),
      rule(),
      ...text(item.order_item_services.map((s) => s.service_name).join(', ')),
      ...(item.initial_condition ? text(`Kondisi: ${item.initial_condition}`) : []),
      ...rows('Masuk', formatDateTime(o.received_at, store.timezone)),
      ...rows('Estimasi', formatDate(o.estimated_done_on), true),
      { kind: 'feed', lines: 3 },
      { kind: 'cut' },
    ])
}
