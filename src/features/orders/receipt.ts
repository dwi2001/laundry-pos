// Teks nota WhatsApp = template "receipt" (lihat messages.ts). File ini dipertahankan untuk import lama.
import type { OrderDetail } from '../../api/orders'
import type { StoreSettings } from '../../api/store'
import { buildMessage } from './messages'

export { statusUrl } from './messages'

export function buildReceiptText(
  detail: OrderDetail,
  store: Pick<StoreSettings, 'name' | 'phone' | 'address' | 'timezone'> & Partial<Pick<StoreSettings, 'paymentInfo' | 'receiptFooter' | 'waTemplates'>>,
  origin: string,
): string {
  return buildMessage('receipt', detail, { paymentInfo: null, receiptFooter: null, waTemplates: {}, ...store }, origin)
}
