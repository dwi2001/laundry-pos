import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { getOrderDetail, getStoreSettings, METHOD_LABEL } from '../../api/orders'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ResultModal, type ResultState } from '../../components/ui/ResultModal'
import { formatDateTime, formatPhone, formatRupiah, waLink } from '../../lib/format'
import { formatDate } from '../../lib/pricing'
import { useAuth } from '../auth/auth-context'
import { ITEM_STATUS_LABEL, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_TYPE_LABEL, STATUS_TONE } from './labels'
import { PaymentModal } from './PaymentModal'
import { buildReceiptText, statusUrl } from './receipt'

const card = 'rounded-xl border border-slate-200 bg-white p-4'

export default function OrderDetailPage() {
  const { id = '' } = useParams()
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [paying, setPaying] = useState<'pay' | 'refund' | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)

  const detailQuery = useQuery({ queryKey: ['order', id], queryFn: () => getOrderDetail(id) })
  const storeQuery = useQuery({ queryKey: ['store-settings'], queryFn: getStoreSettings, staleTime: 5 * 60_000 })

  if (detailQuery.error) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <Alert>{detailQuery.error.message}</Alert>
        <Link to="/order" className="text-sm font-medium text-brand">← Kembali ke daftar order</Link>
      </div>
    )
  }
  if (!detailQuery.data) return <p className="text-sm text-slate-500">Memuat nota…</p>

  const detail = detailQuery.data
  const o = detail.summary
  const cancelled = o.cancelled_at !== null
  const origin = window.location.origin
  const receipt = storeQuery.data ? buildReceiptText(detail, storeQuery.data, origin) : null

  return (
    <div className="mx-auto max-w-3xl space-y-3 pb-6">
      <Link to="/order" className="text-sm font-medium text-brand">← Daftar order</Link>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="font-mono text-xl font-semibold">{o.order_number}</h1>
            <p className="text-sm text-slate-500">
              Diterima {formatDateTime(o.received_at)} · Estimasi {formatDate(o.estimated_done_on)}
              {o.is_express ? ' · Express' : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            <Badge tone={STATUS_TONE[o.order_status ?? '']}>{ORDER_STATUS_LABEL[o.order_status ?? '']}</Badge>
            {o.payment_status && <Badge tone={STATUS_TONE[o.payment_status]}>{PAYMENT_STATUS_LABEL[o.payment_status]}</Badge>}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{o.customer_name}</p>
            <p className="text-sm text-slate-500">{formatPhone(o.customer_phone)}</p>
          </div>
        </div>
        {detail.notes && <p className="mt-2 text-sm text-slate-600">Catatan: {detail.notes}</p>}
      </section>

      <section className={card}>
        <h2 className="mb-2 font-semibold">Barang</h2>
        <ul className="divide-y divide-slate-100">
          {detail.items.map((item) => (
            <li key={item.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-slate-500">{item.tag_code}</p>
                  <p className="font-medium">{[item.item_type, item.brand, item.color, item.size].filter(Boolean).join(' · ')}</p>
                </div>
                <Badge tone={STATUS_TONE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
              </div>
              <ul className="mt-1 text-sm">
                {item.order_item_services.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3">
                    <span>{s.service_name}</span>
                    <span className="tabular-nums">{formatRupiah(s.line_total)}</span>
                  </li>
                ))}
              </ul>
              {item.initial_condition && <p className="mt-1 text-xs text-slate-500">Kondisi awal: {item.initial_condition}</p>}
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="mb-2 font-semibold">Pembayaran</h2>
        <dl className="space-y-1 text-sm">
          <Row label="Subtotal" value={formatRupiah(o.subtotal)} />
          {!!o.discount && <Row label="Diskon" value={`-${formatRupiah(o.discount)}`} />}
          <Row label="Total" value={formatRupiah(o.total)} strong />
          <Row label="Sudah dibayar" value={formatRupiah(o.paid)} />
          <Row label="Sisa tagihan" value={formatRupiah(o.balance)} strong tone={(o.balance ?? 0) > 0 ? 'text-red-600' : 'text-emerald-700'} />
        </dl>
        {detail.payments.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            {detail.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>
                  {PAYMENT_TYPE_LABEL[p.type]} · {METHOD_LABEL[p.method]}
                  <span className="block text-xs text-slate-500">
                    {formatDateTime(p.paid_at)}
                    {p.notes ? ` · ${p.notes}` : ''}
                  </span>
                </span>
                <span className={`tabular-nums ${p.type === 'refund' ? 'text-red-600' : ''}`}>
                  {p.type === 'refund' ? '-' : ''}
                  {formatRupiah(p.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
        {!cancelled && (
          <div className="mt-3 flex flex-wrap gap-2">
            {(o.balance ?? 0) > 0 && <Button onClick={() => setPaying('pay')}>+ Pembayaran</Button>}
            {profile?.role === 'owner' && (o.paid ?? 0) > 0 && (
              <Button variant="secondary" onClick={() => setPaying('refund')}>
                Refund
              </Button>
            )}
          </div>
        )}
      </section>

      <section className={`${card} space-y-2`}>
        <h2 className="font-semibold">Kirim ke pelanggan</h2>
        {receipt && o.customer_phone ? (
          <a
            href={waLink(o.customer_phone, receipt)}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700"
          >
            Kirim nota via WhatsApp
          </a>
        ) : (
          <p className="text-sm text-slate-500">Menyiapkan nota…</p>
        )}
        {o.public_token && (
          <p className="text-xs break-all text-slate-500">
            Link status:{' '}
            <a href={statusUrl(origin, o.public_token)} target="_blank" rel="noreferrer" className="text-brand underline">
              {statusUrl(origin, o.public_token)}
            </a>
          </p>
        )}
      </section>

      <PaymentModal
        mode={paying}
        order={o}
        onClose={() => setPaying(null)}
        onSaved={({ message }) => {
          setPaying(null)
          setResult({ ok: true, message })
          void queryClient.invalidateQueries({ queryKey: ['order', id] })
          void queryClient.invalidateQueries({ queryKey: ['orders'] })
        }}
      />
      <ResultModal result={result} onClose={() => setResult(null)} />
    </div>
  )
}

function Row({ label, value, strong, tone = '' }: { label: string; value: string; strong?: boolean; tone?: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className={`tabular-nums ${strong ? 'font-semibold' : ''} ${tone}`}>{value}</dd>
    </div>
  )
}
