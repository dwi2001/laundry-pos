import type { OrderDetail } from '../../api/orders'

/** Order contoh untuk pratinjau template di Pengaturan (bukan data asli). */
export const SAMPLE_ORDER = {
  now: '2026-12-20T03:00:00Z',
  summary: {
    order_number: 'LS-261212-007', received_at: '2026-12-12T03:15:00Z', customer_name: 'Budi Santoso',
    subtotal: 145000, discount: 10000, total: 135000, paid: 50000, balance: 85000,
    estimated_done_on: '2026-12-15', is_express: false, public_token: 'contoh',
  },
  notes: 'Tali minta diganti',
  createdBy: 'Kasir',
  items: [
    { tag_code: 'LS-261212-007-A', item_type: 'Sneakers', brand: 'Nike', color: 'Putih', size: '42', status: 'done',
      done_at: '2026-12-15T09:00:00Z', order_item_services: [{ service_name: 'Deep Clean', line_total: 55000 }, { service_name: 'Unyellowing', line_total: 30000 }] },
    { tag_code: 'LS-261212-007-B', item_type: 'Tas Ransel', brand: 'Eiger', color: 'Hitam', size: null, status: 'done',
      done_at: '2026-12-15T09:00:00Z', order_item_services: [{ service_name: 'Cuci Tas', line_total: 60000 }] },
  ],
  payments: [],
} as unknown as OrderDetail & { now: string }
