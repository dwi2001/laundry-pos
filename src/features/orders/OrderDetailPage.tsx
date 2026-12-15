import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router'
import { getOrderDetail, getStoreSettings } from '../../api/orders'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button, WhatsAppButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { InfoList } from '../../components/ui/InfoList'
import { Loading } from '../../components/ui/Loading'
import { ResultModal } from '../../components/ui/ResultModal'
import { okResult, type ResultState } from '../../components/ui/result'
import { formatDate, formatDateTime, formatPhone, formatRupiah } from '../../lib/format'
import { useAuth } from '../auth/auth-context'
import { ITEM_STATUS_LABEL, METHOD_LABEL, ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, PAYMENT_TYPE_LABEL, STATUS_TONE } from '../../lib/labels'
import { PaymentModal } from './PaymentModal'
import { changedBy } from './history'
import { StatusHistory } from './StatusHistory'
import { listItemPhotos } from '../../api/photos'
import { ItemPhotos } from '../../components/photo/ItemPhotos'
import { PrintModal, type PrintDoc } from './print/PrintModal'
import { buildMessage, isOverdueForPickup, statusUrl } from './messages'

export default function OrderDetailPage() {
  const { id = '' } = useParams()
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [paying, setPaying] = useState<'pay' | 'refund' | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)
  const [params, setParams] = useSearchParams()
  const printDoc = params.get('cetak') === 'tag' ? 'tag' : params.get('cetak') === 'nota' ? 'nota' : null
  const setPrintDoc = (doc: PrintDoc | null) => setParams(doc ? { cetak: doc } : {}, { replace: true })

  const detailQuery = useQuery({ queryKey: ['order', id], queryFn: () => getOrderDetail(id) })
  const storeQuery = useQuery({ queryKey: ['store-settings'], queryFn: getStoreSettings, staleTime: 5 * 60_000 })
  const itemIds = detailQuery.data?.items.map((it) => it.id) ?? []
  const photosQuery = useQuery({
    queryKey: ['photos', id],
    queryFn: () => listItemPhotos(itemIds),
    enabled: itemIds.length > 0,
    staleTime: 30 * 60_000, // URL foto berlaku 1 jam
  })

  if (detailQuery.error) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <Alert>{detailQuery.error.message}</Alert>
        <Link to="/order" className="text-sm font-medium text-brand">← Kembali ke daftar order</Link>
      </div>
    )
  }
  if (!detailQuery.data) return <Loading label="Memuat nota…" />

  const detail = detailQuery.data
  const o = detail.summary
  const cancelled = o.cancelled_at !== null
  const origin = window.location.origin
  const store = storeQuery.data
  const receipt = store ? buildMessage('receipt', detail, store, origin) : null
  const hasReady = !cancelled && detail.items.some((i) => i.status === 'done')
  const overdue = store ? hasReady && isOverdueForPickup(detail, store.pickupReminderDays) : false

  return (
    <div className="mx-auto max-w-3xl space-y-3 pb-6">
      <Link to="/order" className="text-sm font-medium text-brand">← Daftar order</Link>

      <Card as="section">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="font-mono text-xl font-semibold">{o.order_number}</h1>
            <p className="text-sm text-slate-500">
              Diterima {formatDateTime(o.received_at)}
              {detail.createdBy ? ` oleh ${detail.createdBy}` : ''} · Estimasi {formatDate(o.estimated_done_on)}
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
      </Card>

      <Card as="section">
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
              <div className="mt-2">
                <ItemPhotos
                  item={item}
                  photos={(photosQuery.data ?? []).filter((p) => p.order_item_id === item.id)}
                  userId={profile?.id}
                  onChanged={() => void queryClient.invalidateQueries({ queryKey: ['photos', id] })}
                />
              </div>
              {item.status === 'picked_up' && (
                <p className="mt-1 text-xs font-medium text-slate-700">
                  Diambil {formatDateTime(item.picked_up_at)} · diserahkan oleh{' '}
                  {changedBy(item.status_logs.findLast((l) => l.to_status === 'picked_up'))}
                </p>
              )}
              <StatusHistory logs={item.status_logs} />
            </li>
          ))}
        </ul>
      </Card>

      <Card as="section">
        <h2 className="mb-2 font-semibold">Pembayaran</h2>
        <InfoList
          className="text-sm"
          items={[
            { label: 'Subtotal', value: formatRupiah(o.subtotal) },
            ...(o.discount ? [{ label: 'Diskon', value: `-${formatRupiah(o.discount)}` }] : []),
            { label: 'Total', value: formatRupiah(o.total), strong: true },
            { label: 'Sudah dibayar', value: formatRupiah(o.paid) },
            {
              label: 'Sisa tagihan',
              value: formatRupiah(o.balance),
              strong: true,
              valueClassName: (o.balance ?? 0) > 0 ? 'text-red-600' : 'text-emerald-700',
            },
          ]}
        />
        {detail.payments.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 text-sm">
            {detail.payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>
                  {PAYMENT_TYPE_LABEL[p.type]} · {METHOD_LABEL[p.method]}
                  <span className="block text-xs text-slate-500">
                    {formatDateTime(p.paid_at)}
                    {p.received_by_profile ? ` · dicatat ${p.received_by_profile.full_name}` : ''}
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
      </Card>

      <Card as="section" className="space-y-2">
        <h2 className="font-semibold">Nota & tag</h2>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setPrintDoc('nota')} disabled={!storeQuery.data}>
            🖨 Cetak nota
          </Button>
          <Button variant="secondary" onClick={() => setPrintDoc('tag')} disabled={!storeQuery.data}>
            🏷 Cetak tag barang
          </Button>
        </div>
        {receipt && o.customer_phone ? (
          <WhatsAppButton phone={o.customer_phone} text={receipt} className="w-full">
            Kirim nota via WhatsApp
          </WhatsAppButton>
        ) : (
          <Loading label="Menyiapkan nota…" />
        )}
        {store && o.customer_phone && hasReady && (
          <div className={`grid gap-2 ${overdue ? 'grid-cols-2' : ''}`}>
            <WhatsAppButton phone={o.customer_phone} text={buildMessage('ready', detail, store, origin)} className="w-full">
              Kabari siap diambil
            </WhatsAppButton>
            {overdue && (
              <WhatsAppButton phone={o.customer_phone} text={buildMessage('reminder', detail, store, origin)} className="w-full">
                Ingatkan ambil barang
              </WhatsAppButton>
            )}
          </div>
        )}
        {o.public_token && (
          <p className="text-xs break-all text-slate-500">
            Link status:{' '}
            <a href={statusUrl(origin, o.public_token)} target="_blank" rel="noreferrer" className="text-brand underline">
              {statusUrl(origin, o.public_token)}
            </a>
          </p>
        )}
      </Card>

      <PaymentModal
        mode={paying}
        order={o}
        onClose={() => setPaying(null)}
        onSaved={({ message }) => {
          setPaying(null)
          setResult(okResult(message))
          void queryClient.invalidateQueries({ queryKey: ['order', id] })
          void queryClient.invalidateQueries({ queryKey: ['orders'] })
        }}
      />
      <ResultModal result={result} onClose={() => setResult(null)} />
      {storeQuery.data && (
        <PrintModal
          doc={printDoc}
          detail={detail}
          store={storeQuery.data}
          onDocChange={setPrintDoc}
          onClose={() => setPrintDoc(null)}
        />
      )}
    </div>
  )
}
