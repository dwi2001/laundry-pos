import { useDeferredValue } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { listOrders, ORDER_FILTER_LABEL, type OrderFilter } from '../../api/orders'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { inputClass } from '../../components/ui/styles'
import { formatDateTime, formatRupiah } from '../../lib/format'
import { formatDate } from '../../lib/pricing'
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, STATUS_TONE } from './labels'

const FILTERS = Object.keys(ORDER_FILTER_LABEL) as OrderFilter[]

export default function OrdersPage() {
  // Kata kunci & filter disimpan di URL agar tetap sama saat kembali dari detail nota.
  const [params, setParams] = useSearchParams()
  const term = params.get('q') ?? ''
  const filter = (FILTERS as string[]).includes(params.get('f') ?? '') ? (params.get('f') as OrderFilter) : 'all'
  const deferredTerm = useDeferredValue(term.trim())

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['orders', deferredTerm, filter],
    queryFn: () => listOrders({ term: deferredTerm, filter }),
    placeholderData: keepPreviousData,
  })

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Order</h1>
        <Link to="/kasir" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand/90">
          + Order baru
        </Link>
      </div>

      <input
        type="search"
        value={term}
        onChange={(e) => update({ q: e.target.value })}
        placeholder="Cari no. nota, nama, atau no. HP…"
        aria-label="Cari order"
        className={inputClass}
      />
      <div className="my-3 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => update({ f: f === 'all' ? '' : f })}
            className={`shrink-0 rounded-full border px-3 py-1 text-sm ${
              filter === f ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {ORDER_FILTER_LABEL[f]}
          </button>
        ))}
      </div>

      {error && <Alert>{error.message}</Alert>}
      {isPending && <p className="text-sm text-slate-500">Memuat…</p>}
      {data && data.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          {deferredTerm || filter !== 'all' ? 'Tidak ada order yang cocok.' : 'Belum ada order.'}
        </p>
      )}

      <ul className={`space-y-2 ${isFetching ? 'opacity-70' : ''}`}>
        {data?.map((o) => (
          <li key={o.id}>
            <Link to={`/order/${o.id}`} className="block rounded-xl border border-slate-200 bg-white px-4 py-3 hover:border-brand">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold">{o.order_number}</p>
                  <p className="truncate">{o.customer_name}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge tone={STATUS_TONE[o.order_status ?? '']}>{ORDER_STATUS_LABEL[o.order_status ?? ''] ?? o.order_status}</Badge>
                  {o.payment_status && (
                    <Badge tone={STATUS_TONE[o.payment_status]}>{PAYMENT_STATUS_LABEL[o.payment_status]}</Badge>
                  )}
                </div>
              </div>
              <div className="mt-1 flex flex-wrap justify-between gap-x-4 text-xs text-slate-500">
                <span>
                  {formatDateTime(o.received_at)} · {o.items_total} barang{o.is_express ? ' · Express' : ''}
                </span>
                <span>Estimasi {formatDate(o.estimated_done_on)}</span>
              </div>
              <div className="mt-1 flex justify-between text-sm">
                <span>Total {formatRupiah(o.total)}</span>
                {(o.balance ?? 0) > 0 && <span className="font-medium text-red-600">Sisa {formatRupiah(o.balance)}</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {data && data.length >= 30 && (
        <p className="mt-2 text-center text-xs text-slate-500">Menampilkan 30 terbaru. Persempit pencarian.</p>
      )}
    </div>
  )
}
