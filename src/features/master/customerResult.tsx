import type { Customer } from '../../api/customers'
import type { RpcResult } from '../../api/rpc'
import type { ResultState } from '../../components/ui/ResultModal'
import { formatPhone } from '../../lib/format'

/** Modal berhasil: pesan dari backend + data pelanggan yang dikembalikan backend. */
export function customerSaved({ message, data }: RpcResult<Customer>): ResultState {
  const rows: Array<[string, string]> = [
    ['Nama', data.name],
    ['No. WhatsApp', formatPhone(data.phone)],
    ['Alamat', data.address ?? '-'],
    ['Catatan', data.notes ?? '-'],
  ]
  return {
    ok: true,
    message,
    details: (
      <dl className="space-y-1">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-3">
            <dt className="w-28 shrink-0 text-emerald-700/80">{k}</dt>
            <dd className="min-w-0 break-words font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    ),
  }
}

export const saveFailed = (error: Error): ResultState => ({ ok: false, message: error.message })
