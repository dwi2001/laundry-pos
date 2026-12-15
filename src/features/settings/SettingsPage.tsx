import { useCallback, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch, type Control } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { getStoreSettings, updateStoreSettings, type StoreSettings, type TemplateKey } from '../../api/store'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ChipTabs } from '../../components/ui/ChipTabs'
import { Field } from '../../components/ui/Field'
import { Loading } from '../../components/ui/Loading'
import { Toast } from '../../components/ui/Toast'
import { inputClass } from '../../components/ui/styles'
import { normalizePhone } from '../../lib/phone'
import { buildMessage, DEFAULT_TEMPLATES, PLACEHOLDERS, TEMPLATE_LABEL } from '../orders/messages'
import { SAMPLE_ORDER } from './sample'

const KEYS: TemplateKey[] = ['receipt', 'ready', 'reminder']

const schema = z.object({
  name: z.string().trim().min(1, 'Nama toko wajib diisi').max(60, 'Maksimal 60 karakter'),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^62\d{7,13}$/.test(normalizePhone(v)), 'No. WA tidak valid (contoh 0812xxxx)'),
  address: z.string().trim(),
  paymentInfo: z.string().trim(),
  receiptFooter: z.string().trim(),
  orderPrefix: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => /^[A-Z0-9]{1,6}$/.test(v), '1–6 huruf/angka, mis. LS'),
  expressPercent: z.coerce.number<string>().min(0, 'Minimal 0').max(300, 'Maksimal 300'),
  pickupReminderDays: z.coerce.number<string>().int('Bilangan bulat').min(1, 'Minimal 1').max(365, 'Maksimal 365'),
  receipt: z.string().max(2000, 'Maksimal 2000 karakter'),
  ready: z.string().max(2000, 'Maksimal 2000 karakter'),
  reminder: z.string().max(2000, 'Maksimal 2000 karakter'),
})
type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

export default function SettingsPage() {
  const query = useQuery({ queryKey: ['store-settings'], queryFn: getStoreSettings })
  if (query.error) return <Alert>{query.error.message}</Alert>
  if (!query.data) return <Loading label="Memuat pengaturan…" />
  return <SettingsForm store={query.data} />
}

function SettingsForm({ store }: { store: StoreSettings }) {
  const queryClient = useQueryClient()
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const clearToast = useCallback(() => setToast(null), [])
  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isDirty },
    reset,
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: store.name,
      phone: store.phone ? `0${store.phone.slice(2)}` : '',
      address: store.address ?? '',
      paymentInfo: store.paymentInfo ?? '',
      receiptFooter: store.receiptFooter ?? '',
      orderPrefix: store.orderPrefix,
      expressPercent: String(Math.round(store.expressSurcharge * 100)),
      pickupReminderDays: String(store.pickupReminderDays),
      // Template default ditampilkan agar mudah diubah; bila tidak diubah tetap tersimpan sebagai "pakai default".
      receipt: store.waTemplates.receipt ?? DEFAULT_TEMPLATES.receipt,
      ready: store.waTemplates.ready ?? DEFAULT_TEMPLATES.ready,
      reminder: store.waTemplates.reminder ?? DEFAULT_TEMPLATES.reminder,
    },
  })

  const save = useMutation({
    mutationFn: (v: FormValues) =>
      updateStoreSettings({
        name: v.name,
        phone: v.phone ? normalizePhone(v.phone) : null,
        address: v.address || null,
        paymentInfo: v.paymentInfo || null,
        receiptFooter: v.receiptFooter || null,
        orderPrefix: v.orderPrefix,
        expressSurcharge: v.expressPercent / 100,
        pickupReminderDays: v.pickupReminderDays,
        // Sama dengan default → simpan kosong, supaya ikut perbaikan default aplikasi berikutnya.
        waTemplates: Object.fromEntries(KEYS.map((k) => [k, v[k].trim() === DEFAULT_TEMPLATES[k].trim() ? '' : v[k]])),
      }),
    onSuccess: (result) => {
      setToast({ tone: 'success', message: result.message })
      reset(getValues())
      void queryClient.invalidateQueries({ queryKey: ['store-settings'] })
      void queryClient.invalidateQueries({ queryKey: ['profile'] }) // nama toko di header
    },
    onError: (err) => setToast({ tone: 'error', message: err.message }),
  })

  const prefixChanged = useWatch({ control, name: 'orderPrefix' }).toUpperCase() !== store.orderPrefix

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} noValidate className="mx-auto max-w-3xl space-y-3 pb-28">
      <h1 className="text-xl font-semibold">Pengaturan Toko</h1>

      <Card as="section" className="space-y-4">
        <h2 className="font-semibold">Identitas toko</h2>
        <Field id="s-name" label="Nama toko" error={errors.name?.message} hint="Tampil di header, nota, dan pesan WA.">
          <input id="s-name" className={inputClass} {...register('name')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="s-phone" label="No. WA toko (opsional)" error={errors.phone?.message} hint="Dicetak di nota.">
            <input id="s-phone" inputMode="tel" className={inputClass} placeholder="0812xxxxxxx" {...register('phone')} />
          </Field>
          <Field id="s-address" label="Alamat (opsional)" error={errors.address?.message}>
            <input id="s-address" className={inputClass} {...register('address')} />
          </Field>
        </div>
        <Field
          id="s-payment"
          label="Info pembayaran (opsional)"
          hint="Mis. rekening/QRIS. Tampil di nota & pesan WA hanya bila masih ada sisa tagihan."
          error={errors.paymentInfo?.message}
        >
          <input id="s-payment" className={inputClass} placeholder="BCA 1234567890 a.n. Nama" {...register('paymentInfo')} />
        </Field>
        <Field
          id="s-footer"
          label="Catatan kaki nota (opsional)"
          hint="Dicetak di bawah nota & dipakai {catatan_kaki} di pesan WA."
          error={errors.receiptFooter?.message}
        >
          <textarea id="s-footer" rows={2} className={inputClass} placeholder="Komplain maks. 3 hari setelah barang diambil." {...register('receiptFooter')} />
        </Field>
      </Card>

      <Card as="section" className="space-y-4">
        <h2 className="font-semibold">Aturan order</h2>
        <p className="text-xs text-slate-500">Perubahan hanya berlaku untuk order baru. Order yang sudah berjalan tetap memakai harga & aturan saat dibuat.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            id="s-prefix"
            label="Prefix no. nota"
            error={errors.orderPrefix?.message}
            hint={prefixChanged ? 'Nota baru akan memakai prefix ini; nota lama tidak berubah.' : 'Contoh hasil: LS-261216-001'}
          >
            <input id="s-prefix" className={`${inputClass} uppercase`} maxLength={6} {...register('orderPrefix')} />
          </Field>
          <Field id="s-express" label="Biaya express (%)" error={errors.expressPercent?.message} hint="Dari harga layanan.">
            <input id="s-express" type="number" inputMode="numeric" min={0} max={300} className={inputClass} {...register('expressPercent')} />
          </Field>
          <Field id="s-days" label="Batas belum diambil (hari)" error={errors.pickupReminderDays?.message} hint="Untuk dashboard & tombol pengingat.">
            <input id="s-days" type="number" inputMode="numeric" min={1} max={365} className={inputClass} {...register('pickupReminderDays')} />
          </Field>
        </div>
      </Card>

      <TemplatesCard control={control} errors={errors} register={register} setValue={setValue} store={store} />

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/90 px-4 py-3 backdrop-blur pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <p className="text-sm text-slate-500">{isDirty ? 'Ada perubahan belum disimpan' : 'Semua tersimpan'}</p>
          <Button type="submit" disabled={save.isPending || !isDirty}>
            {save.isPending ? 'Menyimpan…' : 'Simpan pengaturan'}
          </Button>
        </div>
      </div>
      <Toast message={toast?.message ?? null} tone={toast?.tone} onDone={clearToast} />
    </form>
  )
}

type FormApi = ReturnType<typeof useForm<FormInput, unknown, FormValues>>

function TemplatesCard({
  control,
  errors,
  register,
  setValue,
  store,
}: {
  control: Control<FormInput, unknown, FormValues>
  errors: FormApi['formState']['errors']
  register: FormApi['register']
  setValue: FormApi['setValue']
  store: StoreSettings
}) {
  const [key, setKey] = useState<TemplateKey>('receipt')
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const values = useWatch({ control })
  const template = values[key] ?? ''
  const field = register(key)

  const insert = (placeholder: string) => {
    const el = textareaRef.current
    const token = `{${placeholder}}`
    const start = el?.selectionStart ?? template.length
    const end = el?.selectionEnd ?? template.length
    setValue(key, template.slice(0, start) + token + template.slice(end), { shouldDirty: true })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + token.length, start + token.length)
    })
  }

  // Pratinjau memakai nilai yang sedang diketik (nama, alamat, info bayar, catatan kaki).
  const previewStore = {
    ...store,
    name: values.name || store.name,
    address: values.address || null,
    paymentInfo: values.paymentInfo || null,
    receiptFooter: values.receiptFooter || null,
    waTemplates: { [key]: template },
  }
  const preview = buildMessage(key, SAMPLE_ORDER, previewStore, window.location.origin, new Date(SAMPLE_ORDER.now))

  return (
    <Card as="section" className="space-y-3">
      <div>
        <h2 className="font-semibold">Template pesan WhatsApp</h2>
        <p className="text-xs text-slate-500">
          Ketuk placeholder untuk menyisipkan. Baris yang placeholder-nya kosong (mis. diskon 0) otomatis disembunyikan.
        </p>
      </div>
      <ChipTabs options={KEYS.map((k) => ({ value: k, label: TEMPLATE_LABEL[k] }))} value={key} onChange={setKey} />
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-2">
          <textarea
            id={`s-tpl-${key}`}
            aria-label={`Template ${TEMPLATE_LABEL[key]}`}
            rows={14}
            className={`${inputClass} font-mono text-xs leading-relaxed`}
            {...field}
            ref={(el) => {
              field.ref(el)
              textareaRef.current = el
            }}
          />
          {errors[key]?.message && <p className="text-sm text-red-600">{errors[key]?.message}</p>}
          <div className="no-scrollbar flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map((p) => (
              <button
                key={p.key}
                type="button"
                title={p.label}
                onClick={() => insert(p.key)}
                className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-700 transition hover:bg-brand/10 hover:text-brand"
              >
                {`{${p.key}}`}
              </button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={template.trim() === DEFAULT_TEMPLATES[key].trim()}
            onClick={() => setValue(key, DEFAULT_TEMPLATES[key], { shouldDirty: true })}
          >
            ↺ Kembalikan ke default
          </Button>
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">Pratinjau (contoh order)</p>
          <div className="rounded-2xl bg-[#e7f7e3] p-3">
            <p className="rounded-xl rounded-tr-sm bg-white px-3 py-2 text-sm whitespace-pre-wrap shadow-sm">{preview}</p>
          </div>
        </div>
      </div>
    </Card>
  )
}
