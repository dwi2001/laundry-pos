import { type PaymentMethod } from '../../api/orders'
import { METHOD_LABEL } from '../../lib/labels'

/** Pilihan metode bayar (Tunai / Transfer / QRIS) berbentuk tombol segmen. */
export function MethodPicker({ name, value, onChange }: { name: string; value: PaymentMethod; onChange: (m: PaymentMethod) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Metode bayar</legend>
      <div className="flex gap-2">
        {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
          <label
            key={m}
            className={`relative flex-1 cursor-pointer rounded-lg border px-2 py-2 text-center text-sm font-medium has-focus-visible:ring-2 has-focus-visible:ring-brand/40 ${
              value === m ? 'border-brand bg-brand/10 text-brand' : 'border-slate-300 text-slate-700'
            }`}
          >
            <input type="radio" name={name} value={m} checked={value === m} onChange={() => onChange(m)} className="sr-only" />
            {METHOD_LABEL[m]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
