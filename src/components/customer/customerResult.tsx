import type { Customer } from '../../api/customers'
import type { RpcResult } from '../../api/rpc'
import { okResult, type ResultState } from '../ui/result'
import { formatPhone } from '../../lib/format'
import { InfoList } from '../ui/InfoList'

/** Modal berhasil: pesan dari backend + data pelanggan yang dikembalikan backend. */
export function customerSaved({ message, data }: RpcResult<Customer>): ResultState {
  const rows: Array<[string, string]> = [
    ['Nama', data.name],
    ['No. WhatsApp', formatPhone(data.phone)],
    ['Alamat', data.address ?? '-'],
    ['Catatan', data.notes ?? '-'],
  ]
  return okResult(
    message,
    (
      <InfoList variant="columns" labelClassName="text-emerald-700/80" items={rows.map(([label, value]) => ({ label, value }))} />
    ),
  )
}
