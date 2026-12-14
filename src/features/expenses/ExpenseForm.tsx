import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Expense, ExpenseCategory, ExpenseInput } from '../../api/expenses'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { formatRupiah, parseAmount } from '../../lib/format'
import { EXPENSE_CATEGORY_LABEL } from '../../lib/labels'

const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABEL) as ExpenseCategory[]

const schema = z
  .object({
    category: z.enum(CATEGORIES as [ExpenseCategory, ...ExpenseCategory[]]),
    amount: z.string().refine((v) => parseAmount(v) > 0, 'Nominal harus lebih dari 0'),
    spent_on: z.string().min(1, 'Tanggal wajib diisi'),
    description: z.string().trim(),
  })
  .refine((v) => v.category !== 'other' || v.description.length > 0, {
    path: ['description'],
    message: 'Wajib diisi untuk kategori Lainnya',
  })
type FormValues = z.infer<typeof schema>

interface Props {
  initial?: Expense
  /** Tanggal hari ini (zona toko): default & batas maksimal. */
  today: string
  submitting: boolean
  onSubmit: (input: ExpenseInput) => void
  onCancel: () => void
}

export function ExpenseForm({ initial, today, submitting, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: initial?.category ?? 'material',
      amount: initial ? String(initial.amount) : '',
      spent_on: initial?.spent_on ?? today,
      description: initial?.description ?? '',
    },
  })
  const amount = parseAmount(useWatch({ control, name: 'amount' }))

  const submit = handleSubmit((v) =>
    onSubmit({ category: v.category, amount: parseAmount(v.amount), spent_on: v.spent_on, description: v.description || null }),
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="category" label="Kategori">
        <select id="category" className={inputClass} {...register('category')}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {EXPENSE_CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field
          id="amount"
          label="Nominal (Rp)"
          error={errors.amount?.message}
          hint={amount > 0 ? formatRupiah(amount) : undefined}
        >
          <input
            id="amount"
            inputMode="numeric"
            autoComplete="off"
            placeholder="50000"
            className={inputClass}
            aria-invalid={!!errors.amount}
            {...register('amount')}
          />
        </Field>
        <Field id="spent_on" label="Tanggal" error={errors.spent_on?.message}>
          <input id="spent_on" type="date" max={today} className={inputClass} aria-invalid={!!errors.spent_on} {...register('spent_on')} />
        </Field>
      </div>
      <Field id="description" label="Keterangan" error={errors.description?.message}>
        <input
          id="description"
          placeholder="mis. Sabun, sikat, plastik"
          className={inputClass}
          aria-invalid={!!errors.description}
          {...register('description')}
        />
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
