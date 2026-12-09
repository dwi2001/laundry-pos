import { useDeferredValue, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { saveCustomer, searchCustomers, type Customer, type CustomerInput } from '../../api/customers'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ResultModal } from '../../components/ui/ResultModal'
import type { ResultState } from '../../components/ui/result'
import { inputClass } from '../../components/ui/styles'
import { formatPhone, waLink } from '../../lib/format'
import { CustomerForm } from '../../components/customer/CustomerForm'
import { customerSaved } from '../../components/customer/customerResult'
import { errorResult } from '../../components/ui/result'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loading } from '../../components/ui/Loading'

export function CustomersTab() {
  const queryClient = useQueryClient()
  const [term, setTerm] = useState('')
  const deferredTerm = useDeferredValue(term.trim())
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)

  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['customers', deferredTerm],
    queryFn: () => searchCustomers(deferredTerm),
    placeholderData: keepPreviousData,
  })

  const save = useMutation({
    mutationFn: (input: CustomerInput) => saveCustomer(input, editing && editing !== 'new' ? editing.id : undefined),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['customers'] })
      setEditing(null)
      setResult(customerSaved(result))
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
      <div className="mb-3 flex gap-2">
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Cari nama atau no. HP…"
          aria-label="Cari pelanggan"
          className={inputClass}
        />
        <Button onClick={() => setEditing('new')} className="shrink-0">
          + Pelanggan
        </Button>
      </div>

      {error && <Alert>{error.message}</Alert>}
      {isPending && <Loading />}
      {data && data.length === 0 && (
        <EmptyState>
          {deferredTerm ? `Tidak ada pelanggan untuk "${deferredTerm}".` : 'Belum ada pelanggan.'}
        </EmptyState>
      )}

      <ul
        className={`divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white ${isFetching ? 'opacity-70' : ''}`}
      >
        {data?.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{c.name}</p>
              <p className="truncate text-xs text-slate-500">
                {formatPhone(c.phone)}
                {c.address ? ` · ${c.address}` : ''}
              </p>
            </div>
            <a
              href={waLink(c.phone)}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 rounded-lg px-2 py-1 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
            >
              WA
            </a>
            <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
              Ubah
            </Button>
          </li>
        ))}
      </ul>
      {data && data.length >= 30 && (
        <p className="mt-2 text-center text-xs text-slate-500">Menampilkan 30 teratas. Persempit pencarian.</p>
      )}

      <Modal open={editing !== null} title={editing === 'new' ? 'Tambah pelanggan' : 'Ubah pelanggan'} onClose={close}>
        <CustomerForm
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
