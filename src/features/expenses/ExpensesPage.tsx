import { useCallback, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { deleteExpense, listExpenses, saveExpense, type Expense, type ExpenseCategory, type ExpenseInput } from '../../api/expenses'
import { getStoreSettings } from '../../api/orders'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { InfoList } from '../../components/ui/InfoList'
import { Loading } from '../../components/ui/Loading'
import { Modal } from '../../components/ui/Modal'
import { ResultModal } from '../../components/ui/ResultModal'
import { errorResult, type ResultState } from '../../components/ui/result'
import { Toast } from '../../components/ui/Toast'
import { todayIn } from '../../lib/date'
import { formatDate, formatRupiah } from '../../lib/format'
import { EXPENSE_CATEGORY_LABEL } from '../../lib/labels'
import { useAuth } from '../auth/auth-context'
import { ExpenseForm } from './ExpenseForm'
import { formatMonth, groupByDate, monthRange, shiftMonth } from './month'

export default function ExpensesPage() {
  const { profile } = useAuth()
  const isOwner = profile?.role === 'owner'
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<Expense | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Expense | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const clearToast = useCallback(() => setToast(null), [])

  const storeQuery = useQuery({ queryKey: ['store-settings'], queryFn: getStoreSettings, staleTime: 5 * 60_000 })
  const today = storeQuery.data ? todayIn(storeQuery.data.timezone) : null
  const currentMonth = today?.slice(0, 7)
  const monthParam = params.get('bulan')
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth
  const range = month ? monthRange(month) : null

  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['expenses', range?.from, range?.to],
    queryFn: () => listExpenses(range!.from, range!.to),
    enabled: !!range,
    placeholderData: keepPreviousData,
  })

  const done = (message: string) => {
    void queryClient.invalidateQueries({ queryKey: ['expenses'] })
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    setToast(message)
  }

  const save = useMutation({
    mutationFn: (input: ExpenseInput) => saveExpense(input, editing && editing !== 'new' ? editing.id : undefined),
    onSuccess: ({ message }) => {
      setEditing(null)
      done(message)
    },
    onError: (err) => setResult(errorResult(err)),
  })
  const remove = useMutation({
    mutationFn: (id: string) => deleteExpense(id),
    onSuccess: ({ message }) => {
      setDeleting(null)
      done(message)
    },
    onError: (err) => {
      setDeleting(null)
      setResult(errorResult(err, { closeLabel: 'OK' }))
    },
  })

  const setMonth = (m: string) => setParams(m === currentMonth ? {} : { bulan: m }, { replace: true })
  const total = data?.reduce((sum, e) => sum + e.amount, 0) ?? 0
  const byCategory = Object.entries(
    (data ?? []).reduce<Partial<Record<ExpenseCategory, number>>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + e.amount
      return acc
    }, {}),
  ).sort((a, b) => b[1] - a[1]) as [ExpenseCategory, number][]

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">Pengeluaran</h1>
        <Button size="sm" onClick={() => setEditing('new')} disabled={!today}>
          + Catat
        </Button>
      </div>

      {month && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5">
          <Button variant="ghost" size="sm" aria-label="Bulan sebelumnya" onClick={() => setMonth(shiftMonth(month, -1))}>
            ‹
          </Button>
          <p className="font-medium">{formatMonth(month)}</p>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Bulan berikutnya"
            disabled={!currentMonth || month >= currentMonth}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            ›
          </Button>
        </div>
      )}

      {(error ?? storeQuery.error) && <Alert>{(error ?? storeQuery.error)!.message}</Alert>}
      {(isPending || storeQuery.isPending) && !error && !storeQuery.error && <Loading />}

      {data && (
        <div className={`space-y-3 ${isFetching ? 'opacity-70' : ''}`}>
          <Card>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm text-slate-500">{isOwner ? 'Total pengeluaran' : 'Total catatan Anda'}</p>
              <p className="text-2xl font-semibold tabular-nums">{formatRupiah(total)}</p>
            </div>
            {byCategory.length > 0 && (
              <InfoList
                className="mt-3 border-t border-slate-100 pt-3 text-sm"
                items={byCategory.map(([c, amount]) => ({ label: EXPENSE_CATEGORY_LABEL[c], value: formatRupiah(amount) }))}
              />
            )}
          </Card>

          {data.length === 0 ? (
            <EmptyState>Belum ada pengeluaran di bulan ini.</EmptyState>
          ) : (
            groupByDate(data).map((g) => (
              <section key={g.date}>
                <div className="mb-1 flex justify-between px-1 text-sm text-slate-500">
                  <span>{formatDate(g.date)}</span>
                  <span className="tabular-nums">{formatRupiah(g.total)}</span>
                </div>
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {g.rows.map((e) => (
                    <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{EXPENSE_CATEGORY_LABEL[e.category]}</p>
                        <p className="truncate text-sm text-slate-500">
                          {[e.description, isOwner && e.created_by_profile ? `oleh ${e.created_by_profile.full_name}` : null]
                            .filter(Boolean)
                            .join(' · ') || '-'}
                        </p>
                      </div>
                      <span className="shrink-0 font-medium tabular-nums">{formatRupiah(e.amount)}</span>
                      {isOwner && (
                        <div className="flex shrink-0">
                          <Button variant="ghost" size="sm" onClick={() => setEditing(e)}>
                            Ubah
                          </Button>
                          <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(e)}>
                            Hapus
                          </Button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          {!isOwner && (
            <p className="text-center text-xs text-slate-500">Salah catat? Minta owner untuk mengubah atau menghapus.</p>
          )}
        </div>
      )}

      <Modal
        open={editing !== null}
        title={editing === 'new' ? 'Catat pengeluaran' : 'Ubah pengeluaran'}
        onClose={() => {
          setEditing(null)
          save.reset()
        }}
      >
        {today && (
          <ExpenseForm
            key={editing === 'new' ? 'new' : editing?.id}
            initial={editing && editing !== 'new' ? editing : undefined}
            today={today}
            submitting={save.isPending}
            onSubmit={(input) => save.mutate(input)}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={deleting !== null} title="Hapus pengeluaran?" onClose={() => setDeleting(null)}>
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm">
              {EXPENSE_CATEGORY_LABEL[deleting.category]} {formatRupiah(deleting.amount)} pada {formatDate(deleting.spent_on)}
              {deleting.description ? ` (${deleting.description})` : ''} akan dihapus permanen.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleting(null)}>
                Batal
              </Button>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(deleting.id)}>
                {remove.isPending ? 'Menghapus…' : 'Hapus'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ResultModal result={result} onClose={() => setResult(null)} />
      <Toast message={toast} onDone={clearToast} />
    </div>
  )
}
