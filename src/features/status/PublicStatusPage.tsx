import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { getPublicStatus } from '../../api/publicStatus'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { WhatsAppButton } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { InfoList } from '../../components/ui/InfoList'
import { Loading } from '../../components/ui/Loading'
import { formatDate, formatDateTime, formatRupiah } from '../../lib/format'
import { ITEM_STATUS_LABEL, STATUS_TONE } from '../../lib/labels'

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
        {isPending && <Loading label="Memuat status pesanan…" className="text-center" />}
        {error && <Alert>{error.message}</Alert>}
        {data === null && (
          <Card padding="lg" className="text-center">
            <p className="font-semibold">Pesanan tidak ditemukan</p>
            <p className="mt-1 text-sm text-slate-500">Periksa kembali link dari nota WhatsApp Anda.</p>
          </Card>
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
                <Card as="li" key={item.tag_code}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-slate-500">{item.tag_code}</p>
                      <p className="font-medium">{[item.item_type, item.brand].filter(Boolean).join(' · ')}</p>
                      <p className="text-sm text-slate-500">{item.services.join(', ')}</p>
                    </div>
                    <Badge tone={STATUS_TONE[item.status]}>{ITEM_STATUS_LABEL[item.status]}</Badge>
                  </div>
                </Card>
              ))}
            </ul>

            <Card>
              <InfoList
                className="text-sm"
                items={[
                  { label: 'Total', value: formatRupiah(data.total) },
                  { label: 'Dibayar', value: formatRupiah(data.paid) },
                  data.balance > 0
                    ? { label: 'Sisa tagihan', value: formatRupiah(data.balance), strong: true }
                    : { label: 'Status', value: 'Lunas', strong: true },
                ]}
              />
            </Card>

            {data.store_phone && (
              <WhatsAppButton
                phone={data.store_phone}
                text={`Halo, saya mau tanya pesanan ${data.order_number}`}
                className="w-full"
              >
                Tanya via WhatsApp
              </WhatsAppButton>
            )}
          </>
        )}
      </div>
    </div>
  )
}
