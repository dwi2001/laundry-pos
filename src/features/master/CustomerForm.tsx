import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Customer, CustomerInput } from '../../api/customers'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { formatPhone } from '../../lib/format'
import { normalizePhone } from '../../lib/phone'

const schema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi'),
  phone: z
    .string()
    .trim()
    .refine((v) => /^62\d{7,13}$/.test(normalizePhone(v)), 'No. HP tidak valid (mis. 0812xxxxxxx)'),
  address: z.string(),
  notes: z.string(),
})
type FormValues = z.infer<typeof schema>

interface Props {
  initial?: Customer
  submitting: boolean
  error: string | null
  onSubmit: (input: CustomerInput) => void
  onCancel: () => void
}

export function CustomerForm({ initial, submitting, error, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initial?.name ?? '',
      phone: initial ? formatPhone(initial.phone) : '',
      address: initial?.address ?? '',
      notes: initial?.notes ?? '',
    },
  })

  return (
    <form onSubmit={handleSubmit((v) => onSubmit({ ...v, address: v.address || null, notes: v.notes || null }))} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <Field id="c-name" label="Nama" error={errors.name?.message}>
        <input id="c-name" autoComplete="off" className={inputClass} aria-invalid={!!errors.name} {...register('name')} />
      </Field>
      <Field id="c-phone" label="No. WhatsApp" error={errors.phone?.message} hint="Boleh 08xx atau 628xx">
        <input
          id="c-phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          className={inputClass}
          aria-invalid={!!errors.phone}
          {...register('phone')}
        />
      </Field>
      <Field id="c-address" label="Alamat (opsional)">
        <textarea id="c-address" rows={2} className={inputClass} {...register('address')} />
      </Field>
      <Field id="c-notes" label="Catatan (opsional)">
        <input id="c-notes" className={inputClass} {...register('notes')} />
      </Field>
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
