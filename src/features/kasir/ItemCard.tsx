import { useState } from 'react'
import { CATEGORY_LABEL, type Service, type ServiceCategory } from '../../api/services'
import { inputClass } from '../../components/ui/styles'
import { formatRupiah } from '../../lib/format'
import { lineTotal, serviceDays } from '../../lib/pricing'
import { guessCategory, itemLetter, type DraftErrors, type DraftItem } from './orderDraft'

interface Props {
  index: number
  item: DraftItem
  services: Service[]
  isExpress: boolean
  expressRate: number
  errors: DraftErrors
  expanded: boolean
  canRemove: boolean
  onExpand: () => void
  onChange: (patch: Partial<DraftItem>) => void
  onRemove: () => void
}

const smallInput = inputClass.replace('px-3 py-2.5', 'px-2.5 py-2')

export function ItemCard(props: Props) {
  const { index, item, services, isExpress, expressRate, errors, expanded, canRemove, onExpand, onRemove } = props
  const rate = isExpress ? expressRate : 0
  const selected = services.filter((s) => item.serviceIds.includes(s.id))
  const subtotal = selected.reduce((sum, s) => sum + lineTotal(s.price, 1, rate), 0)
  const hasError = Object.keys(errors).some((k) => k.startsWith(`items.${index}.`))
  const title = `Barang ${itemLetter(index)}`

  if (!expanded) {
    // Ringkas: 1 baris per barang agar halaman tidak memanjang.
    return (
      <div
        className={`flex items-center gap-3 rounded-xl border bg-white px-4 py-3 ${hasError ? 'border-red-400' : 'border-slate-200'}`}
      >
        <button type="button" onClick={onExpand} className="min-w-0 flex-1 text-left">
          <p className="truncate font-medium">
            {title} · {item.item_type || <span className="text-slate-400">belum diisi</span>}
            {item.brand ? ` ${item.brand}` : ''}
          </p>
          <p className={`truncate text-sm ${hasError ? 'text-red-600' : 'text-slate-500'}`}>
            {hasError
              ? 'Ada isian yang perlu diperbaiki'
              : `${selected.map((s) => s.name).join(', ') || 'Belum ada layanan'} · ${formatRupiah(subtotal)}`}
          </p>
        </button>
        <button type="button" onClick={onExpand} className="shrink-0 text-sm font-medium text-brand">
          Ubah
        </button>
      </div>
    )
  }

  return (
    <fieldset className="rounded-xl border border-brand/40 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <legend className="font-semibold">{title}</legend>
        {canRemove && (
          <button type="button" onClick={onRemove} className="text-sm font-medium text-red-600 hover:underline">
            Hapus
          </button>
        )}
      </div>
      <ItemFields {...props} />
      <ServicePicker {...props} rate={rate} />
      <div className="mt-4">
        <label htmlFor={`item-${item.key}-cond`} className="mb-1 block text-sm font-medium text-slate-700">
          Kondisi awal
        </label>
        <textarea
          id={`item-${item.key}-cond`}
          rows={2}
          value={item.initial_condition}
          onChange={(e) => props.onChange({ initial_condition: e.target.value })}
          placeholder="Noda, sobek, sol lepas, dll."
          className={smallInput}
        />
        <label className="mt-2 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={item.condition_agreed}
            onChange={(e) => props.onChange({ condition_agreed: e.target.checked })}
            className="mt-0.5 size-4 accent-brand"
          />
          <span>Pelanggan setuju dengan kondisi awal barang</span>
        </label>
        <FieldError message={errors[`items.${index}.condition_agreed`]} />
      </div>
    </fieldset>
  )
}

function ItemFields({ index, item, errors, onChange }: Props) {
  const id = (name: string) => `item-${item.key}-${name}`
  const typeError = errors[`items.${index}.item_type`]
  return (
    <div className="space-y-2">
      <div>
        <label htmlFor={id('type')} className="mb-1 block text-sm font-medium text-slate-700">
          Jenis barang
        </label>
        <input
          id={id('type')}
          list="item-type-options"
          value={item.item_type}
          onChange={(e) => onChange({ item_type: e.target.value })}
          placeholder="mis. Sneakers, Tas Ransel"
          aria-invalid={!!typeError}
          autoComplete="off"
          className={smallInput}
        />
        <FieldError message={typeError} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['brand', 'Merek'],
            ['color', 'Warna'],
            ['size', 'Ukuran'],
          ] as const
        ).map(([field, label]) => (
          <div key={field} className="min-w-0">
            <label htmlFor={id(field)} className="mb-1 block text-xs font-medium text-slate-600">
              {label}
            </label>
            <input
              id={id(field)}
              value={item[field]}
              onChange={(e) => onChange({ [field]: e.target.value })}
              autoComplete="off"
              className={smallInput}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

function ServicePicker({ index, item, services, isExpress, errors, onChange, rate }: Props & { rate: number }) {
  const categories = (Object.keys(CATEGORY_LABEL) as ServiceCategory[]).filter((c) =>
    services.some((s) => s.category === c),
  )
  // Tab default mengikuti jenis barang, sampai kasir memilih tab sendiri.
  const [manualTab, setManualTab] = useState<ServiceCategory | null>(null)
  const guessed = guessCategory(item.item_type)
  const tab = manualTab ?? (categories.includes(guessed) ? guessed : categories[0])
  const countIn = (c: ServiceCategory) =>
    services.filter((s) => s.category === c && item.serviceIds.includes(s.id)).length
  const error = errors[`items.${index}.services`]

  const toggle = (serviceId: string) =>
    onChange({
      serviceIds: item.serviceIds.includes(serviceId)
        ? item.serviceIds.filter((x) => x !== serviceId)
        : [...item.serviceIds, serviceId],
    })

  return (
    <div className="mt-4">
      <p className="mb-1 text-sm font-medium text-slate-700">Layanan</p>
      {categories.length > 1 && (
        <div role="tablist" className="mb-2 flex gap-1 rounded-lg bg-slate-100 p-1">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={tab === c}
              onClick={() => setManualTab(c)}
              className={`flex-1 rounded-md px-2 py-1.5 text-sm font-medium ${
                tab === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {CATEGORY_LABEL[c]}
              {countIn(c) > 0 && (
                <span className="ml-1 rounded-full bg-brand px-1.5 text-xs text-white">{countIn(c)}</span>
              )}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {services
          .filter((s) => s.category === tab)
          .map((s) => {
            const on = item.serviceIds.includes(s.id)
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(s.id)}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-sm leading-tight ${
                  on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                <span className="line-clamp-2 font-medium">{s.name}</span>
                <span className={`block text-xs ${on ? 'text-white/80' : 'text-slate-500'}`}>
                  {formatRupiah(lineTotal(s.price, 1, rate))} · {serviceDays(s.estimated_days, isExpress)}h
                </span>
              </button>
            )
          })}
      </div>
      <FieldError message={error} />
    </div>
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
