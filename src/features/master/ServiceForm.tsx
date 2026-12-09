import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { type Service, type ServiceInput } from '../../api/services'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { CATEGORY_LABEL } from '../../lib/labels'

const schema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{1,10}$/, 'Huruf besar/angka/-, maks. 10 karakter (mis. S01)'),
  name: z.string().trim().min(1, 'Nama layanan wajib diisi'),
  category: z.enum(['shoe', 'bag', 'other']),
  price: z.number({ error: 'Harga wajib diisi' }).int('Tanpa desimal').min(0, 'Tidak boleh minus'),
  estimated_days: z.number({ error: 'Estimasi wajib diisi' }).int().min(0, 'Tidak boleh minus').max(60),
  description: z.string().trim(),
  is_active: z.boolean(),
})
type FormValues = z.infer<typeof schema>

interface Props {
  initial?: Service
  submitting: boolean
  error: string | null
  onSubmit: (input: ServiceInput) => void
  onCancel: () => void
}

export function ServiceForm({ initial, submitting, error, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: initial?.code ?? '',
      name: initial?.name ?? '',
      category: initial?.category ?? 'shoe',
      price: initial?.price ?? undefined,
      estimated_days: initial?.estimated_days ?? 3,
      description: initial?.description ?? '',
      is_active: initial?.is_active ?? true,
    },
  })

  const submit = handleSubmit((v) => onSubmit({ ...v, description: v.description || null }))

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-3 gap-3">
        <Field id="code" label="Kode" error={errors.code?.message}>
          <input id="code" className={`${inputClass} uppercase`} aria-invalid={!!errors.code} {...register('code')} />
        </Field>
        <Field id="category" label="Kategori" className="col-span-2">
          <select id="category" className={inputClass} {...register('category')}>
            {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="name" label="Nama layanan" error={errors.name?.message}>
        <input id="name" className={inputClass} aria-invalid={!!errors.name} {...register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="price" label="Harga (Rp)" error={errors.price?.message}>
          <input
            id="price"
            type="number"
            inputMode="numeric"
            min={0}
            step={1000}
            className={inputClass}
            aria-invalid={!!errors.price}
            {...register('price', { valueAsNumber: true })}
          />
        </Field>
        <Field id="estimated_days" label="Estimasi (hari)" error={errors.estimated_days?.message}>
          <input
            id="estimated_days"
            type="number"
            inputMode="numeric"
            min={0}
            className={inputClass}
            aria-invalid={!!errors.estimated_days}
            {...register('estimated_days', { valueAsNumber: true })}
          />
        </Field>
      </div>
      <Field id="description" label="Keterangan (opsional)">
        <input id="description" className={inputClass} {...register('description')} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 accent-brand" {...register('is_active')} />
        Aktif (bisa dipilih saat membuat order)
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan…' : 'Simpan'}
        </Button>
      </div>
    </form>
  )
}
