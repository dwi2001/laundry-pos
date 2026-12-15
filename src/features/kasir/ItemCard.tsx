import { useState } from 'react'
import { type Service, type ServiceCategory } from '../../api/services'
import { FieldError } from '../../components/ui/Field'
import { inputSmClass } from '../../components/ui/styles'
import { formatRupiah } from '../../lib/format'
import { lineTotal, serviceDays } from '../../lib/pricing'
import { DraftPhotos } from './DraftPhotos'
import { guessCategory, itemLetter, type DraftErrors, type DraftItem } from './orderDraft'
import { SegmentedTabs } from '../../components/ui/SegmentedTabs'
import { CATEGORY_LABEL } from '../../lib/labels'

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
        className={`surface surface-link flex items-center gap-3 rounded-2xl px-4 py-3 ${hasError ? 'border-red-300! bg-red-50/40!' : ''}`}
      >
        <LetterBadge letter={itemLetter(index)} error={hasError} />
        <button type="button" onClick={onExpand} className="min-w-0 flex-1 text-left">
          <p className="truncate font-medium">
            {title} · {item.item_type || <span className="text-slate-400">belum diisi</span>}
            {item.brand ? ` ${item.brand}` : ''}
          </p>
          <p className={`truncate text-sm ${hasError ? 'text-red-600' : 'text-slate-500'}`}>
            {hasError
              ? 'Ada isian yang perlu diperbaiki'
              : `${selected.map((s) => s.name).join(', ') || 'Belum ada layanan'} · ${formatRupiah(subtotal)}${item.photos.length ? ` · ${item.photos.length} foto` : ''}`}
          </p>
        </button>
        <button type="button" onClick={onExpand} className="shrink-0 rounded-full bg-brand/10 px-3 py-1 text-sm font-medium text-brand">
          Ubah
        </button>
      </div>
    )
  }

  return (
    <fieldset className="surface rounded-2xl p-4 ring-2 ring-brand/10">
      <div className="mb-3 flex items-center justify-between gap-3">
        <legend className="flex items-center gap-2.5 font-semibold">
          <LetterBadge letter={itemLetter(index)} active />
          {title}
        </legend>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-full px-3 py-1 text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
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
          className={inputSmClass}
        />
        <label className="mt-2 flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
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
      <DraftPhotos photos={item.photos} onChange={(photos) => props.onChange({ photos })} />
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
          className={inputSmClass}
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
              className={inputSmClass}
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
      <p className="mb-1.5 text-sm font-medium text-slate-700">Layanan</p>
      {categories.length > 1 && (
        <SegmentedTabs
          size="sm"
          className="mb-2"
          options={categories.map((c) => ({ value: c, label: CATEGORY_LABEL[c], badge: countIn(c) }))}
          value={tab}
          onChange={setManualTab}
        />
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
                className={`relative rounded-2xl border px-3 py-2.5 pr-8 text-left text-sm leading-snug transition active:scale-[0.98] ${
                  on
                    ? 'border-brand/30 bg-brand/[0.07] text-brand shadow-sm shadow-brand/10'
                    : 'border-transparent bg-slate-100/70 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  aria-hidden
                  className={`absolute top-2.5 right-2.5 grid size-[18px] place-items-center rounded-full text-[11px] leading-none transition ${
                    on ? 'bg-brand text-white' : 'bg-white text-transparent ring-1 ring-slate-300'
                  }`}
                >
                  ✓
                </span>
                <span className="line-clamp-2 font-medium">{s.name}</span>
                <span className={`mt-0.5 block text-xs ${on ? 'text-brand/75' : 'text-slate-500'}`}>
                  {formatRupiah(lineTotal(s.price, 1, rate))} · {serviceDays(s.estimated_days, isExpress)} hari
                </span>
              </button>
            )
          })}
      </div>
      <FieldError message={error} />
    </div>
  )
}

/** Lingkaran huruf barang (A, B, …). */
function LetterBadge({ letter, active, error }: { letter: string; active?: boolean; error?: boolean }) {
  const tone = error ? 'bg-red-100 text-red-700' : active ? 'bg-brand text-white' : 'bg-brand/10 text-brand'
  return (
    <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${tone}`}>
      {letter}
    </span>
  )
}
