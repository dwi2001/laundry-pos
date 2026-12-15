import { useState, type InputHTMLAttributes, type Ref } from 'react'
import { FieldError } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'

type Props = {
  id: string
  label: string
  error?: string
  hint?: string
  ref?: Ref<HTMLInputElement>
} & InputHTMLAttributes<HTMLInputElement>

/** Input password dengan tombol Lihat/Sembunyi. */
export function PasswordField({ id, label, error, hint, ...input }: Props) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          className={`${inputClass} pr-20`}
          {...input}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="absolute inset-y-0 right-0 px-3 text-sm font-medium text-brand"
          aria-pressed={show}
          aria-label={show ? `Sembunyikan ${label.toLowerCase()}` : `Lihat ${label.toLowerCase()}`}
        >
          {show ? 'Sembunyi' : 'Lihat'}
        </button>
      </div>
      {error ? <FieldError message={error} /> : hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  )
}
