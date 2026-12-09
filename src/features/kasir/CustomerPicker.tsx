import { useDeferredValue, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { saveCustomer, searchCustomers, type Customer, type CustomerInput } from '../../api/customers'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ResultModal } from '../../components/ui/ResultModal'
import type { ResultState } from '../../components/ui/result'
import { inputClass } from '../../components/ui/styles'
import { formatPhone } from '../../lib/format'
import { CustomerForm } from '../../components/customer/CustomerForm'
import { customerSaved } from '../../components/customer/customerResult'
import { errorResult } from '../../components/ui/result'

interface Props {
  value: Customer | null
  onChange: (customer: Customer | null) => void
  error?: string
}

export function CustomerPicker({ value, onChange, error }: Props) {
  const queryClient = useQueryClient()
  const [term, setTerm] = useState('')
  const deferredTerm = useDeferredValue(term.trim())
  const [adding, setAdding] = useState(false)
  const [result, setResult] = useState<ResultState | null>(null)

  const { data, isFetching } = useQuery({
    queryKey: ['customers', deferredTerm, 'picker'],
    queryFn: () => searchCustomers(deferredTerm, 8),
    enabled: !value && deferredTerm.length >= 2,
    placeholderData: keepPreviousData,
  })

  const create = useMutation({
    mutationFn: (input: CustomerInput) => saveCustomer(input),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['customers'] })
      setAdding(false)
      setTerm('')
      onChange(result.data)
      setResult(customerSaved(result))
    },
    onError: (err) => setResult(errorResult(err)),
  })

  // Posisi sama di kedua cabang (indeks 0 fragment) agar tidak dipasang ulang saat pelanggan terpilih.
  const resultModal = <ResultModal result={result} onClose={() => setResult(null)} />

  if (value) {
    return (
      <>
      {resultModal}
      <div className="flex items-center gap-3 rounded-xl border border-brand/30 bg-brand/5 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{value.name}</p>
          <p className="text-sm text-slate-600">{formatPhone(value.phone)}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
          Ganti
        </Button>
      </div>
      </>
    )
  }

  const showResults = deferredTerm.length >= 2 && data

  return (
    <>
    {resultModal}
    <div>
      <div className="flex gap-2">
        <input
          id="customer-search"
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Cari nama / no. HP…"
          aria-invalid={!!error}
          autoComplete="off"
          className={inputClass}
        />
        <Button variant="secondary" className="shrink-0" onClick={() => setAdding(true)}>
          + Baru
        </Button>
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}

      {showResults && (
        <ul
          className={`mt-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white ${isFetching ? 'opacity-70' : ''}`}
        >
          {data.length === 0 && (
            <li className="px-4 py-3 text-sm text-slate-500">
              Tidak ditemukan.{' '}
              <button type="button" className="font-medium text-brand underline" onClick={() => setAdding(true)}>
                Tambah pelanggan baru
              </button>
            </li>
          )}
          {data.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onChange(c)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50"
              >
                <span className="truncate font-medium">{c.name}</span>
                <span className="shrink-0 text-sm text-slate-500">{formatPhone(c.phone)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={adding} title="Tambah pelanggan" onClose={() => { setAdding(false); create.reset() }}>
        <CustomerForm
          submitting={create.isPending}
          error={null}
          onSubmit={(input) => create.mutate(input)}
          onCancel={() => { setAdding(false); create.reset() }}
        />
      </Modal>
    </div>
    </>
  )
}
