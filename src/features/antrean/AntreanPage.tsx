import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { BOARD_STATUSES, listQueue, setItemStatus, subscribeQueue, type BoardStatus, type QueueItem } from '../../api/queue'
import { Alert } from '../../components/ui/Alert'
import { ButtonLink } from '../../components/ui/Button'
import { ChipTabs } from '../../components/ui/ChipTabs'
import { EmptyState } from '../../components/ui/EmptyState'
import { Loading } from '../../components/ui/Loading'
import { ResultModal } from '../../components/ui/ResultModal'
import { errorResult, type ResultState } from '../../components/ui/result'
import { inputClass } from '../../components/ui/styles'
import { Toast } from '../../components/ui/Toast'
import { ITEM_STATUS_LABEL } from '../../lib/labels'
import { addDaysInZone } from '../../lib/pricing'
import { useAuth } from '../auth/auth-context'
import type { StatusAction } from './actions'
import { NoteModal } from './NoteModal'
import { QueueCard } from './QueueCard'

const QUEUE_KEY = ['queue']

export default function AntreanPage() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const tab = (BOARD_STATUSES as readonly string[]).includes(params.get('s') ?? '') ? (params.get('s') as BoardStatus) : 'queued'
  const [term, setTerm] = useState('')
  const deferredTerm = useDeferredValue(term.trim().toLowerCase())
  const [pending, setPending] = useState<{ item: QueueItem; action: StatusAction } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [failure, setFailure] = useState<ResultState | null>(null)

  const { data, isPending, error } = useQuery({ queryKey: QUEUE_KEY, queryFn: listQueue })

  // Realtime: perubahan dari HP/laptop lain langsung memuat ulang board.
  useEffect(() => subscribeQueue(() => void queryClient.invalidateQueries({ queryKey: QUEUE_KEY })), [queryClient])

  const change = useMutation({
    mutationFn: ({ item, action, note }: { item: QueueItem; action: StatusAction; note?: string }) =>
      setItemStatus(item.id, action.to, note),
    onSuccess: ({ message }) => {
      setPending(null)
      setToast(message)
      void queryClient.invalidateQueries({ queryKey: QUEUE_KEY })
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      void queryClient.invalidateQueries({ queryKey: ['order'] })
    },
    onError: (err, { item }) =>
      setFailure(
        errorResult(err, {
          closeLabel: 'Tutup',
          details: (
            <ButtonLink to={`/order/${item.order.id}`} variant="secondary" size="sm">
              Buka nota {item.order.order_number}
            </ButtonLink>
          ),
        }),
      ),
  })

  const counts = useMemo(() => {
    const c = Object.fromEntries(BOARD_STATUSES.map((s) => [s, 0])) as Record<BoardStatus, number>
    for (const it of data ?? []) c[it.status as BoardStatus] += 1
    return c
  }, [data])

  const visible = (data ?? []).filter(
    (it) =>
      it.status === tab &&
      (!deferredTerm ||
        [it.tag_code, it.item_type, it.brand, it.order.customer?.name].some((v) => v?.toLowerCase().includes(deferredTerm))),
  )
  const today = addDaysInZone(0)

  const onAction = (item: QueueItem, action: StatusAction) => {
    if (action.needsNote) setPending({ item, action })
    else change.mutate({ item, action })
  }

  if (!profile) return null

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-3 text-xl font-semibold">Antrean</h1>
      <input
        type="search"
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Cari kode tag, barang, atau pelanggan…"
        aria-label="Cari barang"
        className={inputClass}
      />
      <ChipTabs
        className="my-3"
        options={BOARD_STATUSES.map((s) => ({ value: s, label: ITEM_STATUS_LABEL[s], count: counts[s] }))}
        value={tab}
        onChange={(s) => setParams({ s }, { replace: true })}
      />

      {error && <Alert>{error.message}</Alert>}
      {isPending && <Loading />}
      {data && visible.length === 0 && (
        <EmptyState>
          {deferredTerm ? 'Tidak ada barang yang cocok.' : `Tidak ada barang berstatus ${ITEM_STATUS_LABEL[tab]}.`}
        </EmptyState>
      )}
      <ul className="space-y-2">
        {visible.map((item) => (
          <QueueCard
            key={item.id}
            item={item}
            role={profile.role}
            today={today}
            busy={change.isPending && change.variables?.item.id === item.id}
            onAction={onAction}
          />
        ))}
      </ul>

      <NoteModal
        title={pending ? `${pending.action.label} · ${pending.item.tag_code}` : null}
        submitting={change.isPending}
        onSubmit={(note) => pending && change.mutate({ ...pending, note })}
        onClose={() => setPending(null)}
      />
      <ResultModal result={failure} onClose={() => setFailure(null)} />
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
