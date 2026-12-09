import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createOrder, getStoreSettings, METHOD_LABEL, type OrderSummary, type PaymentMethod } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import { listServices } from '../../api/services'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { inputClass } from '../../components/ui/styles'
import { formatRupiah } from '../../lib/format'
import { addDaysInZone, formatDate } from '../../lib/pricing'
import { CustomerPicker } from './CustomerPicker'
import { ItemCard } from './ItemCard'
import {
  emptyDraft, firstItemWithError, ITEM_TYPES, newItem, parseAmount, quoteDraft, toNewOrder, validateDraft,
  type DraftErrors, type DraftItem, type OrderDraft,
} from './orderDraft'

const sectionClass = 'rounded-xl border border-slate-200 bg-white p-4'
const compactInput = inputClass.replace('px-3 py-2.5', 'px-2.5 py-2')

export function OrderForm({ onCreated }: { onCreated: (result: RpcResult<OrderSummary>) => void }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<OrderDraft>(emptyDraft)
  // Hanya 1 barang yang terbuka; sisanya tampil ringkas agar halaman tidak memanjang di HP.
  const [openKey, setOpenKey] = useState<string | null>(() => draft.items[0].key)
  const [showErrors, setShowErrors] = useState(false)

  const servicesQuery = useQuery({ queryKey: ['services', 'active'], queryFn: () => listServices() })
  const settingsQuery = useQuery({ queryKey: ['store-settings'], queryFn: getStoreSettings, staleTime: 5 * 60_000 })

  const services = useMemo(() => servicesQuery.data ?? [], [servicesQuery.data])
  const serviceMap = useMemo(() => new Map(services.map((s) => [s.id, s])), [services])
  const expressRate = settingsQuery.data?.expressSurcharge ?? 0.5
  const quote = quoteDraft(draft, serviceMap, expressRate)
  const errors: DraftErrors = showErrors ? validateDraft(draft, quote) : {}
  const pay = parseAmount(draft.payAmount)
  const balance = quote.total - (Number.isNaN(pay) ? 0 : pay)

  const save = useMutation({
    mutationFn: () => createOrder(toNewOrder(draft)),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      onCreated(result)
    },
  })

  const set = (patch: Partial<OrderDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const setItem = (key: string, patch: Partial<DraftItem>) =>
    setDraft((d) => ({ ...d, items: d.items.map((it) => (it.key === key ? { ...it, ...patch } : it)) }))

  const addItem = () => {
    const item = newItem()
    set({ items: [...draft.items, item] })
    setOpenKey(item.key)
  }

  const removeItem = (key: string) => {
    const items = draft.items.filter((it) => it.key !== key)
    set({ items })
    if (openKey === key) setOpenKey(items[items.length - 1]?.key ?? null)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setShowErrors(true)
    const found = validateDraft(draft, quote)
    if (Object.keys(found).length > 0) {
      const idx = firstItemWithError(found)
      if (idx !== null) setOpenKey(draft.items[idx].key)
      // Bawa kasir ke isian pertama yang salah (setelah pesan error ter-render).
      requestAnimationFrame(() =>
        document
          .querySelector('[data-field-error], [aria-invalid="true"]')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      )
      return
    }
    save.mutate()
  }

  if (servicesQuery.error) return <Alert>{servicesQuery.error.message}</Alert>
  if (servicesQuery.isPending) return <p className="text-sm text-slate-500">Memuat layanan…</p>
  if (services.length === 0) {
    return <Alert tone="info">Belum ada layanan aktif. Tambahkan dulu di menu Master → Layanan & Harga.</Alert>
  }

  const errorCount = Object.keys(errors).length
  // Tanpa tahun agar muat di bar bawah HP: "Jum, 11 Des".
  const estimate =
    quote.maxDays > 0 ? formatDate(addDaysInZone(quote.maxDays, settingsQuery.data?.timezone)).replace(/ \d{4}$/, '') : null

  return (
    <form onSubmit={submit} noValidate className="space-y-3 pb-28">
      <section className={sectionClass}>
        <label htmlFor="customer-search" className="mb-2 block font-semibold">
          Pelanggan
        </label>
        <CustomerPicker value={draft.customer} onChange={(customer) => set({ customer })} error={errors.customer} />
      </section>

      {draft.items.map((item, i) => (
        <ItemCard
          key={item.key}
          index={i}
          item={item}
          services={services}
          isExpress={draft.isExpress}
          expressRate={expressRate}
          errors={errors}
          expanded={openKey === item.key}
          canRemove={draft.items.length > 1}
          onExpand={() => setOpenKey(item.key)}
          onChange={(patch) => setItem(item.key, patch)}
          onRemove={() => removeItem(item.key)}
        />
      ))}
      <datalist id="item-type-options">
        {ITEM_TYPES.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <Button variant="secondary" className="w-full" onClick={addItem}>
        + Tambah barang
      </Button>

      <section className={`${sectionClass} space-y-3`}>
        <p className="font-semibold">Pembayaran</p>
        <label className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
          <input
            type="checkbox"
            checked={draft.isExpress}
            onChange={(e) => set({ isExpress: e.target.checked })}
            className="size-4 accent-brand"
          />
          <span className="text-sm">
            <span className="font-medium">Express</span>
            <span className="text-slate-500"> · +{Math.round(expressRate * 100)}%, selesai 2× lebih cepat</span>
          </span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="discount" className="mb-1 block text-sm font-medium text-slate-700">
              Diskon (Rp)
            </label>
            <input
              id="discount"
              inputMode="numeric"
              value={draft.discount}
              onChange={(e) => set({ discount: e.target.value })}
              placeholder="0"
              aria-invalid={!!errors.discount}
              className={compactInput}
            />
            <FieldError message={errors.discount} />
          </div>
          <div>
            <div className="mb-1 flex items-baseline justify-between">
              <label htmlFor="pay-amount" className="text-sm font-medium text-slate-700">
                Bayar/DP (Rp)
              </label>
              <button
                type="button"
                disabled={quote.total <= 0}
                onClick={() => set({ payAmount: String(quote.total) })}
                className="text-xs font-medium text-brand disabled:text-slate-400"
              >
                Lunas
              </button>
            </div>
            <input
              id="pay-amount"
              inputMode="numeric"
              value={draft.payAmount}
              onChange={(e) => set({ payAmount: e.target.value })}
              placeholder="0 = bayar nanti"
              aria-invalid={!!errors.payAmount}
              className={compactInput}
            />
            <FieldError message={errors.payAmount} />
          </div>
        </div>
        <fieldset>
          <legend className="sr-only">Metode bayar</legend>
          <div className="flex gap-2">
            {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
              <label
                key={m}
                className={`relative flex-1 cursor-pointer rounded-lg border px-2 py-2 text-center text-sm font-medium ${
                  draft.payMethod === m ? 'border-brand bg-brand/10 text-brand' : 'border-slate-300 text-slate-700'
                }`}
              >
                <input
                  type="radio"
                  name="pay-method"
                  value={m}
                  checked={draft.payMethod === m}
                  onChange={() => set({ payMethod: m })}
                  className="sr-only"
                />
                {METHOD_LABEL[m]}
              </label>
            ))}
          </div>
        </fieldset>
        <input
          id="notes"
          aria-label="Catatan order"
          value={draft.notes}
          onChange={(e) => set({ notes: e.target.value })}
          placeholder="Catatan order (opsional)"
          className={compactInput}
        />
      </section>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 py-2.5 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] backdrop-blur">
        <div className="mx-auto max-w-3xl">
          {save.error && (
            <div className="mb-2">
              <Alert>{save.error.message}</Alert>
            </div>
          )}
          {errorCount > 0 && <p className="mb-1.5 text-sm text-red-600">Ada {errorCount} isian yang perlu diperbaiki.</p>}
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="font-semibold tabular-nums">Total {formatRupiah(quote.total)}</p>
              <p className="truncate text-xs text-slate-500">
                Sisa {formatRupiah(balance)}
                {estimate ? ` · Selesai ${estimate}` : ''}
              </p>
            </div>
            <Button type="submit" className="shrink-0" disabled={save.isPending}>
              {save.isPending ? 'Menyimpan…' : 'Simpan order'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p data-field-error className="mt-1 text-sm text-red-600">
      {message}
    </p>
  )
}
