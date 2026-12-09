import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listServices, saveService, type Service, type ServiceInput } from '../../api/services'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ResultModal } from '../../components/ui/ResultModal'
import { errorResult, okResult, type ResultState } from '../../components/ui/result'
import { formatRupiah } from '../../lib/format'
import { ServiceForm } from './ServiceForm'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loading } from '../../components/ui/Loading'
import { CATEGORY_LABEL } from '../../lib/labels'

export function ServicesTab({ canEdit }: { canEdit: boolean }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Service | 'new' | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)

  const { data, isPending, error } = useQuery({
    queryKey: ['services', { includeInactive: canEdit }],
    queryFn: () => listServices({ includeInactive: canEdit }),
  })

  const save = useMutation({
    mutationFn: (input: ServiceInput) => saveService(input, editing && editing !== 'new' ? editing.id : undefined),
    onSuccess: ({ message, data }) => {
      void queryClient.invalidateQueries({ queryKey: ['services'] })
      setEditing(null)
      setResult(okResult(message, `${data.code} · ${data.name} · ${formatRupiah(data.price)}`))
    },
    // Form tetap terbuka di belakang modal gagal, isian tidak hilang.
    onError: (err) => setResult(errorResult(err)),
  })

  const close = () => {
    setEditing(null)
    save.reset()
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">
          {canEdit ? 'Atur layanan & harga.' : 'Daftar layanan aktif (hanya owner yang bisa mengubah).'}
        </p>
        {canEdit && <Button onClick={() => setEditing('new')}>+ Layanan</Button>}
      </div>

      {error && <Alert>{error.message}</Alert>}
      {isPending && <Loading />}
      {data && data.length === 0 && (
        <EmptyState>
          Belum ada layanan.{canEdit && ' Klik "+ Layanan" untuk menambah.'}
        </EmptyState>
      )}

      <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {data?.map((s) => (
          <li key={s.id} className={`flex items-center gap-3 px-4 py-3 ${s.is_active ? '' : 'opacity-50'}`}>
            <span className="w-12 shrink-0 font-mono text-xs text-slate-500">{s.code}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {s.name}
                {!s.is_active && <span className="ml-2 text-xs font-normal text-slate-500">(nonaktif)</span>}
              </p>
              <p className="text-xs text-slate-500">
                {CATEGORY_LABEL[s.category]} · {s.estimated_days} hari
                {s.description ? ` · ${s.description}` : ''}
              </p>
            </div>
            <span className="shrink-0 font-medium tabular-nums">{formatRupiah(s.price)}</span>
            {canEdit && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>
                Ubah
              </Button>
            )}
          </li>
        ))}
      </ul>

      <Modal open={editing !== null} title={editing === 'new' ? 'Tambah layanan' : 'Ubah layanan'} onClose={close}>
        <ServiceForm
          key={editing === 'new' ? 'new' : editing?.id}
          initial={editing && editing !== 'new' ? editing : undefined}
          submitting={save.isPending}
          error={null}
          onSubmit={(input) => save.mutate(input)}
          onCancel={close}
        />
      </Modal>
      <ResultModal result={result} onClose={() => setResult(null)} />
    </section>
  )
}
