import { CATEGORY_LABEL, type Service, type ServiceCategory } from '../../api/services'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { formatRupiah } from '../../lib/format'
import { lineTotal, serviceDays } from '../../lib/pricing'
import type { DraftErrors, DraftItem } from './orderDraft'

interface Props {
  index: number
  item: DraftItem
  services: Service[]
  isExpress: boolean
  expressRate: number
  errors: DraftErrors
  canRemove: boolean
  onChange: (patch: Partial<DraftItem>) => void
  onRemove: () => void
}

export function ItemCard({ index, item, services, isExpress, expressRate, errors, canRemove, onChange, onRemove }: Props) {
  const id = (name: string) => `item-${item.key}-${name}`
  const err = (name: string) => errors[`items.${index}.${name}`]
  const rate = isExpress ? expressRate : 0
  const groups = (Object.keys(CATEGORY_LABEL) as ServiceCategory[])
    .map((cat) => ({ cat, list: services.filter((s) => s.category === cat) }))
    .filter((g) => g.list.length > 0)

  const toggle = (serviceId: string) =>
    onChange({
      serviceIds: item.serviceIds.includes(serviceId)
        ? item.serviceIds.filter((x) => x !== serviceId)
        : [...item.serviceIds, serviceId],
    })

  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <legend className="font-semibold">Barang {String.fromCharCode(65 + index)}</legend>
        {canRemove && (
          <button type="button" onClick={onRemove} className="text-sm font-medium text-red-600 hover:underline">
            Hapus barang
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field id={id('type')} label="Jenis barang" error={err('item_type')} className="sm:col-span-2">
          <input
            id={id('type')}
            list="item-type-options"
            value={item.item_type}
            onChange={(e) => onChange({ item_type: e.target.value })}
            placeholder="mis. Sneakers, Tas Ransel"
            aria-invalid={!!err('item_type')}
            autoComplete="off"
            className={inputClass}
          />
        </Field>
        <Field id={id('brand')} label="Merek">
          <input id={id('brand')} value={item.brand} onChange={(e) => onChange({ brand: e.target.value })} className={inputClass} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={id('color')} label="Warna">
            <input id={id('color')} value={item.color} onChange={(e) => onChange({ color: e.target.value })} className={inputClass} />
          </Field>
          <Field id={id('size')} label="Ukuran">
            <input id={id('size')} value={item.size} onChange={(e) => onChange({ size: e.target.value })} className={inputClass} />
          </Field>
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-slate-700">Layanan</p>
        {groups.map((g) => (
          <div key={g.cat} className="mb-2">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">{CATEGORY_LABEL[g.cat]}</p>
            <div className="flex flex-wrap gap-2">
              {g.list.map((s) => {
                const on = item.serviceIds.includes(s.id)
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(s.id)}
                    className={`rounded-lg border px-3 py-2 text-left text-sm ${
                      on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-brand'
                    }`}
                  >
                    <span className="block font-medium">{s.name}</span>
                    <span className={`block text-xs ${on ? 'text-white/80' : 'text-slate-500'}`}>
                      {formatRupiah(lineTotal(s.price, 1, rate))} · {serviceDays(s.estimated_days, isExpress)} hari
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {err('services') && <p data-field-error className="text-sm text-red-600">{err('services')}</p>}
      </div>

      <Field id={id('cond')} label="Kondisi awal" hint="Noda, sobek, sol lepas, dll. Foto menyusul di tahap berikutnya." className="mt-4">
        <textarea
          id={id('cond')}
          rows={2}
          value={item.initial_condition}
          onChange={(e) => onChange({ initial_condition: e.target.value })}
          className={inputClass}
        />
      </Field>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={item.condition_agreed}
          onChange={(e) => onChange({ condition_agreed: e.target.checked })}
          className="mt-0.5 size-4 accent-brand"
        />
        <span>Pelanggan setuju dengan kondisi awal barang</span>
      </label>
      {err('condition_agreed') && <p data-field-error className="mt-1 text-sm text-red-600">{err('condition_agreed')}</p>}
    </fieldset>
  )
}
