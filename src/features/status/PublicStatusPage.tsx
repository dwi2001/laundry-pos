import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { getPublicStatus } from '../../api/publicStatus'
import { Badge } from '../../components/ui/Badge'
import { formatDateTime, formatRupiah, waLink } from '../../lib/format'
import { formatDate } from '../../lib/pricing'
import { ITEM_STATUS_LABEL, STATUS_TONE } from '../orders/labels'

/** Halaman publik untuk pelanggan (tanpa login), dibuka dari link di nota WA. */
export default function PublicStatusPage() {
  const { token = '' } = useParams()
  const { data, isPending, error } = useQuery({
    queryKey: ['public-status', token],
    queryFn: () => getPublicStatus(token),
    refetchInterval: 60_000,
  })

  return (
    <div className="min-h-full bg-slate-50 px-4 py-6 text-slate-900">
      <div className="mx-auto max-w-md space-y-3">
        {isPending && <p className="text-center text-sm text-slate-500">Memuat status pesanan…</p>}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error.message}</p>}
        {data === null && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
            <p className="font-semibold">Pesanan tidak ditemukan</p>
            <p className="mt-1 text-sm text-slate-500">Periksa kembali link dari nota WhatsApp Anda.</p>
          </div>
        )}
        {data && (
          <>
            <header className="rounded-xl bg-brand p-4 text-white">
              <p className="text-sm text-white/80">{data.store_name}</p>
              <h1 className="font-mono text-xl font-semibold">{data.order_number}</h1>
              <p className="text-sm text-white/80">
                Diterima {formatDateTime(data.received_at)}
                {data.is_cancelled ? ' · Dibatalkan' : ` · Estimasi selesai ${formatDate(data.estimated_done_on)}`}
              </p>
            </header>

            <ul className="space-y-2">
              {data.items.map((item) => (
                <li key={item.tag_code} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-slate-500">{item.tag_code}</p>
                      <p className="font-medium">{[item.item_type, item.brand].filter(Boolean).join(' · ')}</p>
                      <p className="text-sm text-slate-500">{item.services.join(', ')}</p>
                    </div>
                    <Badge tone={STATUS_TONE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
                  </div>
                </li>
              ))}
            </ul>

            <dl className="space-y-1 rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Total</dt><dd>{formatRupiah(data.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Dibayar</dt><dd>{formatRupiah(data.paid)}</dd></div>
              <div className="flex justify-between font-semibold">
                <dt>{data.balance > 0 ? 'Sisa tagihan' : 'Status'}</dt>
                <dd>{data.balance > 0 ? formatRupiah(data.balance) : 'Lunas'}</dd>
              </div>
            </dl>

            {data.store_phone && (
              <a
                href={waLink(data.store_phone, `Halo, saya mau tanya pesanan ${data.order_number}`)}
                target="_blank"
                rel="noreferrer"
                className="block rounded-lg bg-emerald-600 px-4 py-2.5 text-center font-medium text-white hover:bg-emerald-700"
              >
                Tanya via WhatsApp
              </a>
            )}
          </>
        )}
      </div>
    </div>
  )
}
