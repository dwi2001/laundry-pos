import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createOrder, getStoreSettings, METHOD_LABEL, type OrderSummary, type PaymentMethod } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import { listServices } from '../../api/services'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { formatRupiah } from '../../lib/format'
import { addDaysInZone, formatDate } from '../../lib/pricing'
import { CustomerPicker } from './CustomerPicker'
import { ItemCard } from './ItemCard'
import {
  emptyDraft, ITEM_TYPES, newItem, parseAmount, quoteDraft, toNewOrder, validateDraft,
  type DraftErrors, type DraftItem, type OrderDraft,
} from './orderDraft'

const sectionClass = 'rounded-xl border border-slate-200 bg-white p-4'

export function OrderForm({ onCreated }: { onCreated: (result: RpcResult<OrderSummary>) => void }) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<OrderDraft>(emptyDraft)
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

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setShowErrors(true)
    if (Object.keys(validateDraft(draft, quote)).length > 0) {
      // Bawa kasir ke isian pertama yang salah (setelah pesan error ter-render).
      requestAnimationFrame(() =>
        document.querySelector('[data-field-error], [aria-invalid="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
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

  return (
    <form onSubmit={submit} noValidate className="space-y-4 pb-40">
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
          canRemove={draft.items.length > 1}
          onChange={(patch) => setItem(item.key, patch)}
          onRemove={() => set({ items: draft.items.filter((it) => it.key !== item.key) })}
        />
      ))}
      <datalist id="item-type-options">
        {ITEM_TYPES.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
      <Button variant="secondary" className="w-full" onClick={() => set({ items: [...draft.items, newItem()] })}>
        + Tambah barang
      </Button>

      <section className={`${sectionClass} space-y-4`}>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={draft.isExpress}
            onChange={(e) => set({ isExpress: e.target.checked })}
            className="mt-1 size-4 accent-brand"
          />
          <span>
            <span className="font-medium">Express</span>
            <span className="block text-sm text-slate-500">
              Harga +{Math.round(expressRate * 100)}%, waktu pengerjaan jadi setengahnya
            </span>
          </span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="discount" label="Diskon (Rp)" error={errors.discount}>
            <input
              id="discount"
              inputMode="numeric"
              value={draft.discount}
              onChange={(e) => set({ discount: e.target.value })}
              placeholder="0"
              aria-invalid={!!errors.discount}
              className={inputClass}
            />
          </Field>
          <Field id="notes" label="Catatan order (opsional)">
            <input id="notes" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} className={inputClass} />
          </Field>
        </div>
      </section>

      <section className={`${sectionClass} space-y-3`}>
        <p className="font-semibold">Pembayaran sekarang</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="pay-amount" label="Nominal DP / bayar (Rp)" error={errors.payAmount} hint="Kosongkan jika bayar saat ambil">
            <div className="flex gap-2">
              <input
                id="pay-amount"
                inputMode="numeric"
                value={draft.payAmount}
                onChange={(e) => set({ payAmount: e.target.value })}
                placeholder="0"
                aria-invalid={!!errors.payAmount}
                className={inputClass}
              />
              <Button
                variant="secondary"
                size="sm"
                className="shrink-0"
                disabled={quote.total <= 0}
                onClick={() => set({ payAmount: String(quote.total) })}
              >
                Lunas
              </Button>
            </div>
          </Field>
          <fieldset>
            <legend className="mb-1 block text-sm font-medium text-slate-700">Metode</legend>
            <div className="flex gap-2">
              {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
                <label
                  key={m}
                  className={`flex-1 cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-medium ${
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
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.05)] backdrop-blur">
        <div className="mx-auto max-w-3xl">
          {save.error && (
            <div className="mb-2">
              <Alert>{save.error.message}</Alert>
            </div>
          )}
          {errorCount > 0 && (
            <p className="mb-2 text-sm text-red-600">Ada {errorCount} isian yang perlu diperbaiki.</p>
          )}
          <dl className="mb-2 grid grid-cols-2 gap-x-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-slate-500">Subtotal</dt>
              <dd>{formatRupiah(quote.subtotal)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Total</dt>
              <dd className="font-semibold">{formatRupiah(quote.total)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Sisa tagihan</dt>
              <dd className="font-semibold">{formatRupiah(balance)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Estimasi selesai</dt>
              <dd>{quote.maxDays > 0 ? formatDate(addDaysInZone(quote.maxDays, settingsQuery.data?.timezone)) : '-'}</dd>
            </div>
          </dl>
          <Button type="submit" className="w-full" disabled={save.isPending}>
            {save.isPending ? 'Menyimpan…' : 'Simpan order'}
          </Button>
        </div>
      </div>
    </form>
  )
}
