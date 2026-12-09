import type { Customer } from '../../api/customers'
import type { ResultState } from '../../components/ui/ResultModal'
import { formatPhone } from '../../lib/format'

type Mode = 'create' | 'update'

/** Isi modal hasil simpan pelanggan, memakai data balikan dari server. */
export function customerSaved(customer: Customer, mode: Mode): ResultState {
  const rows: Array<[string, string]> = [
    ['Nama', customer.name],
    ['No. WhatsApp', formatPhone(customer.phone)],
    ['Alamat', customer.address ?? '-'],
    ['Catatan', customer.notes ?? '-'],
  ]
  return {
    ok: true,
    title: mode === 'create' ? 'Pelanggan berhasil ditambahkan' : 'Pelanggan berhasil diperbarui',
    body: (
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

export function customerFailed(error: Error, mode: Mode): ResultState {
  return {
    ok: false,
    title: mode === 'create' ? 'Gagal menambahkan pelanggan' : 'Gagal memperbarui pelanggan',
    body: (
      <>
        <p className="font-medium">{error.message}</p>
        <p className="mt-1 text-red-600/80">Data yang sudah diisi tidak hilang. Perbaiki lalu simpan lagi.</p>
      </>
    ),
  }
}
