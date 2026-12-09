import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CATEGORY_LABEL, createService, listServices, updateService, type Service } from '../../api/services'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { formatRupiah } from '../../lib/format'
import { ServiceForm } from './ServiceForm'

export function ServicesTab({ canEdit }: { canEdit: boolean }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Service | 'new' | null>(null)

  const { data, isPending, error } = useQuery({
    queryKey: ['services', { includeInactive: canEdit }],
    queryFn: () => listServices({ includeInactive: canEdit }),
  })

  const save = useMutation({
    mutationFn: (input: Parameters<typeof createService>[0]) =>
      editing && editing !== 'new' ? updateService(editing.id, input) : createService(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['services'] })
      setEditing(null)
    },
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
      {isPending && <p className="text-sm text-slate-500">Memuat…</p>}
      {data && data.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          Belum ada layanan.{canEdit && ' Klik "+ Layanan" untuk menambah.'}
        </p>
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
          error={save.error?.message ?? null}
          onSubmit={(input) => save.mutate(input)}
          onCancel={close}
        />
      </Modal>
    </section>
  )
}
