import { Link } from 'react-router'
import type { OrderSummary } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import { Button } from '../../components/ui/Button'
import { formatPhone, formatRupiah } from '../../lib/format'
import { formatDate } from '../../lib/pricing'

const PAYMENT_LABEL: Record<string, string> = { paid: 'Lunas', partial: 'DP', unpaid: 'Belum bayar' }

export function OrderSuccess({ result, onNew }: { result: RpcResult<OrderSummary>; onNew: () => void }) {
  const order = result.data
  const rows: Array<[string, string]> = [
    ['Pelanggan', `${order.customer_name ?? '-'} · ${formatPhone(order.customer_phone)}`],
    ['Jumlah barang', `${order.items_total ?? 0}${order.is_express ? ' · Express' : ''}`],
    ['Estimasi selesai', formatDate(order.estimated_done_on)],
    ['Total', formatRupiah(order.total)],
    ['Sudah dibayar', formatRupiah(order.paid)],
    ['Sisa tagihan', formatRupiah(order.balance)],
  ]

  return (
    <div className="rounded-xl border border-emerald-200 bg-white p-6">
      <p className="text-sm font-medium text-emerald-700">✓ {result.message}</p>
      <h1 className="mt-1 font-mono text-2xl font-semibold tracking-wide">{order.order_number}</h1>
      {order.payment_status && (
        <p className="mt-1 text-sm text-slate-600">Status bayar: {PAYMENT_LABEL[order.payment_status] ?? order.payment_status}</p>
      )}
      <dl className="mt-4 divide-y divide-slate-100 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2">
            <dt className="text-slate-500">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-slate-500">
        Tulis kode tag ({order.order_number}-A, -B, …) di label tiap barang.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Link
          to={`/order/${order.id}`}
          className="flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700"
        >
          Lihat nota & kirim WA
        </Link>
        <Button variant="secondary" onClick={onNew}>
          + Order baru
        </Button>
      </div>
    </div>
  )
}
