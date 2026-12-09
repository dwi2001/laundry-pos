// Teks nota untuk dikirim lewat WhatsApp (format *tebal* WhatsApp).
import type { OrderDetail, StoreSettings } from '../../api/orders'
import { formatDateTime, formatRupiah } from '../../lib/format'
import { formatDate } from '../../lib/pricing'

export function statusUrl(origin: string, token: string): string {
  return `${origin}/s/${token}`
}

export function buildReceiptText(
  { summary: o, items, notes }: OrderDetail,
  store: Pick<StoreSettings, 'name' | 'phone' | 'address' | 'timezone'>,
  origin: string,
): string {
  const lines: string[] = [`*${store.name}*`]
  if (store.address) lines.push(store.address)
  lines.push('', `*Nota ${o.order_number}*`, `Tanggal: ${formatDateTime(o.received_at, store.timezone)}`, `Pelanggan: ${o.customer_name ?? '-'}`, '')

  for (const item of items) {
    const code = item.tag_code.split('-').pop()
    const desc = [item.item_type, item.brand, item.color, item.size].filter(Boolean).join(' ')
    lines.push(`${code}. ${desc}${item.status === 'cancelled' ? ' (batal)' : ''}`)
    for (const s of item.order_item_services) {
      lines.push(`   - ${s.service_name}: ${formatRupiah(s.line_total)}`)
    }
  }

  lines.push('', `Subtotal: ${formatRupiah(o.subtotal)}`)
  if (o.discount) lines.push(`Diskon: -${formatRupiah(o.discount)}`)
  lines.push(`*Total: ${formatRupiah(o.total)}*`, `Dibayar: ${formatRupiah(o.paid)}`)
  lines.push((o.balance ?? 0) <= 0 ? '*Status: LUNAS*' : `*Sisa tagihan: ${formatRupiah(o.balance)}*`)
  lines.push('', `Estimasi selesai: ${formatDate(o.estimated_done_on)}${o.is_express ? ' (Express)' : ''}`)
  if (notes) lines.push(`Catatan: ${notes}`)
  if (o.public_token) lines.push('', `Cek status pesanan:`, statusUrl(origin, o.public_token))
  lines.push('', 'Terima kasih 🙏')
  return lines.join('\n')
}
