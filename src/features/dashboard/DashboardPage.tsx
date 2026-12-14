import type { ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { getDashboard, type Dashboard, type QueueStatus } from '../../api/dashboard'
import { getStoreSettings } from '../../api/orders'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Card } from '../../components/ui/Card'
import { ChipTabs } from '../../components/ui/ChipTabs'
import { EmptyState } from '../../components/ui/EmptyState'
import { InfoList } from '../../components/ui/InfoList'
import { Loading } from '../../components/ui/Loading'
import { formatDate, formatDateTime, formatRupiah } from '../../lib/format'
import { ITEM_STATUS_LABEL, METHOD_LABEL, STATUS_TONE } from '../../lib/labels'
import { todayIn } from '../../lib/date'
import { PERIOD_LABEL, PERIODS, periodRange, type PeriodKey } from './period'

const QUEUE_ORDER: QueueStatus[] = ['queued', 'in_progress', 'qc', 'complaint', 'done']

export default function DashboardPage() {
  const [params, setParams] = useSearchParams()
  const period = (PERIODS as string[]).includes(params.get('p') ?? '') ? (params.get('p') as PeriodKey) : 'month'

  const storeQuery = useQuery({ queryKey: ['store-settings'], queryFn: getStoreSettings, staleTime: 5 * 60_000 })
  const timezone = storeQuery.data?.timezone
  const range = timezone ? periodRange(period, todayIn(timezone)) : null

  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['dashboard', range?.from, range?.to],
    queryFn: () => getDashboard(range!.from, range!.to),
    enabled: !!range,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      {(error ?? storeQuery.error) && <Alert>{(error ?? storeQuery.error)!.message}</Alert>}
      {(isPending || storeQuery.isPending) && !error && !storeQuery.error && <Loading />}

      {data && (
        <div className={`space-y-4 ${isFetching ? 'opacity-70' : ''}`}>
          <Attention data={data} />
          <QueueCard queue={data.queue} />

          <section className="space-y-3">
            <ChipTabs
              options={PERIODS.map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
              value={period}
              onChange={(p) => setParams(p === 'month' ? {} : { p }, { replace: true })}
            />
            <p className="text-sm text-slate-500">
              Keuangan {data.from === data.to ? formatDate(data.from) : `${formatDate(data.from)} – ${formatDate(data.to)}`}
            </p>
            <Finance data={data} />
            <ByService rows={data.by_service} />
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <ItemList
              title="Terlambat"
              hint="Belum selesai dan sudah lewat estimasi"
              total={data.overdue_count}
              empty="Tidak ada barang terlambat."
              items={data.overdue.map((it) => ({
                ...it,
                right: <span className="font-medium text-red-600">{it.days} hari</span>,
                meta: (
                  <>
                    <Badge tone={STATUS_TONE[it.status]}>{ITEM_STATUS_LABEL[it.status]}</Badge>
                    {it.is_express && <Badge tone="bg-amber-100 text-amber-800">Express</Badge>}
                    <span>Estimasi {formatDate(it.estimated_done_on)}</span>
                  </>
                ),
              }))}
            />
            <ItemList
              title="Belum diambil"
              hint={`Selesai lebih dari ${data.pickup_reminder_days} hari`}
              total={data.unclaimed_count}
              empty="Tidak ada barang yang lama belum diambil."
              items={data.unclaimed.map((it) => ({
                ...it,
                right: <span className="font-medium text-amber-700">{it.days} hari</span>,
                meta: <span>Selesai {formatDateTime(it.done_at)}</span>,
              }))}
            />
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub, tone = '', to }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string; to?: string }) {
  const body = (
    <>
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </>
  )
  return to ? (
    <Link to={to} className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-brand">
      {body}
    </Link>
  ) : (
    <Card>{body}</Card>
  )
}

function Attention({ data }: { data: Dashboard }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <Stat
        label="Terlambat"
        value={data.overdue_count}
        sub="barang lewat estimasi"
        tone={data.overdue_count > 0 ? 'text-red-600' : ''}
      />
      <Stat
        label="Belum diambil"
        value={data.unclaimed_count}
        sub={`selesai > ${data.pickup_reminder_days} hari`}
        tone={data.unclaimed_count > 0 ? 'text-amber-700' : ''}
      />
      <div className="col-span-2 md:col-span-1">
        <Stat
          label="Piutang"
          value={formatRupiah(data.receivable.amount)}
          sub={`${data.receivable.count} nota belum lunas`}
          to="/order?f=unpaid"
        />
      </div>
    </div>
  )
}

function QueueCard({ queue }: { queue: Dashboard['queue'] }) {
  return (
    <Link to="/antrean" className="block rounded-xl border border-slate-200 bg-white p-4 hover:border-brand">
      <p className="mb-2 text-sm font-medium text-slate-700">Antrean saat ini</p>
      <dl className="grid grid-cols-5 gap-2 text-center">
        {QUEUE_ORDER.map((s) => (
          <div key={s}>
            <dd className="text-xl font-semibold tabular-nums">{queue[s]}</dd>
            <dt className="text-xs text-slate-500">{s === 'done' ? 'Siap ambil' : ITEM_STATUS_LABEL[s]}</dt>
          </div>
        ))}
      </dl>
    </Link>
  )
}

function Finance({ data }: { data: Dashboard }) {
  const f = data.finance
  const cashProfit = f.cash_in - f.refund - f.expenses
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Nilai order" value={formatRupiah(f.sales)} sub={`${f.orders} nota · ${f.items} barang`} />
        <Stat label="Uang masuk" value={formatRupiah(f.cash_in)} sub="DP + pelunasan" />
      </div>
      <Card>
        <InfoList
          variant="divided"
          items={[
            ...(['cash', 'transfer', 'qris'] as const).map((m) => ({ label: METHOD_LABEL[m], value: formatRupiah(f.by_method[m]) })),
            { label: 'Refund', value: f.refund ? `− ${formatRupiah(f.refund)}` : formatRupiah(0) },
            {
              label: (
                <Link to="/pengeluaran" className="underline decoration-slate-300 underline-offset-2 hover:text-brand">
                  Pengeluaran
                </Link>
              ),
              value: f.expenses ? `− ${formatRupiah(f.expenses)}` : formatRupiah(0) },
            {
              label: 'Laba kas',
              value: formatRupiah(cashProfit),
              strong: true,
              valueClassName: cashProfit < 0 ? 'text-red-600' : '',
            },
          ]}
        />
      </Card>
    </div>
  )
}

function ByService({ rows }: { rows: Dashboard['by_service'] }) {
  const max = Math.max(...rows.map((r) => r.amount), 1)
  return (
    <Card>
      <p className="mb-3 text-sm font-medium text-slate-700">Pendapatan per layanan</p>
      {rows.length === 0 ? (
        <EmptyState>Belum ada order di periode ini.</EmptyState>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  {r.name} <span className="text-slate-400">× {r.qty}</span>
                </span>
                <span className="shrink-0 tabular-nums">{formatRupiah(r.amount)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                <div className="h-1.5 rounded-full bg-brand" style={{ width: `${(r.amount / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && <p className="mt-3 text-xs text-slate-500">Harga sebelum diskon nota.</p>}
    </Card>
  )
}

interface ListItem {
  order_id: string
  order_number: string
  tag_code: string
  item_type: string
  brand: string | null
  customer_name: string
  right: ReactNode
  meta: ReactNode
}

function ItemList({ title, hint, total, empty, items }: { title: string; hint: string; total: number; empty: string; items: ListItem[] }) {
  return (
    <Card>
      <div className="mb-3">
        <p className="text-sm font-medium text-slate-700">
          {title} <span className="text-slate-400">({total})</span>
        </p>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
      {items.length === 0 ? (
        <EmptyState>{empty}</EmptyState>
      ) : (
        <ul className="-mx-2 divide-y divide-slate-100">
          {items.map((it) => (
            <li key={it.tag_code}>
              <Link to={`/order/${it.order_id}`} className="block rounded-lg px-2 py-2 hover:bg-slate-50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-semibold">{it.tag_code}</p>
                    <p className="truncate text-sm">
                      {it.customer_name} · {[it.item_type, it.brand].filter(Boolean).join(' ')}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm">{it.right}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">{it.meta}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > items.length && (
        <p className="mt-2 text-center text-xs text-slate-500">Menampilkan {items.length} dari {total}, paling lama di atas.</p>
      )}
    </Card>
  )
}
