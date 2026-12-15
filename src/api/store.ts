import { getSupabase } from '../lib/supabase'
import { toAppError } from './errors'
import { callRpc } from './rpc'

export type TemplateKey = 'receipt' | 'ready' | 'reminder'

export interface StoreSettings {
  name: string
  /** No. WA toko, format 62xxxxxxxxxx. */
  phone: string | null
  address: string | null
  /** Info rekening / QRIS / e-wallet untuk ditampilkan di nota & pesan. */
  paymentInfo: string | null
  /** Catatan kaki nota cetak & WA, mis. kebijakan komplain. */
  receiptFooter: string | null
  orderPrefix: string
  /** 0.5 = +50%. */
  expressSurcharge: number
  pickupReminderDays: number
  timezone: string
  /** Template WA yang diubah owner; kunci yang tidak ada = pakai default aplikasi. */
  waTemplates: Partial<Record<TemplateKey, string>>
}

export async function getStoreSettings(): Promise<StoreSettings> {
  const { data, error } = await getSupabase()
    .from('stores')
    .select('name, phone, address, payment_info, receipt_footer, order_prefix, express_surcharge, pickup_reminder_days, timezone, wa_templates')
    .single()
  if (error) throw toAppError(error)
  return {
    name: data.name,
    phone: data.phone,
    address: data.address,
    paymentInfo: data.payment_info,
    receiptFooter: data.receipt_footer,
    orderPrefix: data.order_prefix,
    expressSurcharge: Number(data.express_surcharge),
    pickupReminderDays: data.pickup_reminder_days,
    timezone: data.timezone,
    waTemplates: (data.wa_templates ?? {}) as StoreSettings['waTemplates'],
  }
}

export type StoreSettingsInput = Omit<StoreSettings, 'timezone'>

/** Simpan pengaturan (owner). Template kosong otomatis kembali ke default. */
export function updateStoreSettings(input: StoreSettingsInput) {
  return callRpc<unknown, 'update_store_settings'>('update_store_settings', {
    p: {
      name: input.name,
      phone: input.phone ?? '',
      address: input.address ?? '',
      payment_info: input.paymentInfo ?? '',
      receipt_footer: input.receiptFooter ?? '',
      order_prefix: input.orderPrefix,
      express_surcharge: input.expressSurcharge,
      pickup_reminder_days: input.pickupReminderDays,
      wa_templates: input.waTemplates,
    },
  })
}
