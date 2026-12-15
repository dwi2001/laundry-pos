import type { OrderSummary } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import { Button, ButtonLink } from '../../components/ui/Button'
import { formatDate, formatPhone, formatRupiah } from '../../lib/format'
import { InfoList } from '../../components/ui/InfoList'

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
    <div className="surface rounded-2xl p-6 ring-2 ring-emerald-100">
      <p className="text-sm font-medium text-emerald-700">✓ {result.message}</p>
      <h1 className="mt-1 font-mono text-2xl font-semibold tracking-wide">{order.order_number}</h1>
      {order.payment_status && (
        <p className="mt-1 text-sm text-slate-600">Status bayar: {PAYMENT_LABEL[order.payment_status] ?? order.payment_status}</p>
      )}
      <InfoList variant="divided" className="mt-4 text-sm" items={rows.map(([label, value]) => ({ label, value }))} />
      <p className="mt-4 text-xs text-slate-500">
        Cetak tag atau tulis kode ({order.order_number}-A, -B, …) di label tiap barang. Foto kondisi awal bisa
        ditambahkan di halaman nota (Lihat nota → Barang → + Sebelum).
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <ButtonLink to={`/order/${order.id}?cetak=nota`} variant="secondary">
          🖨 Cetak nota & tag
        </ButtonLink>
        <ButtonLink to={`/order/${order.id}`} variant="success">
          Lihat nota & kirim WA
        </ButtonLink>
        <Button variant="secondary" onClick={onNew}>
          + Order baru
        </Button>
      </div>
    </div>
  )
}
