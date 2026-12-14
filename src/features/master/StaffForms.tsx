import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { UserRole } from '../../api/auth'
import { generatePassword, type NewStaff, type Staff } from '../../api/staff'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { inputClass } from '../../components/ui/styles'
import { ROLE_LABEL } from '../auth/roles'

const ROLES = Object.keys(ROLE_LABEL) as UserRole[]
const roleEnum = z.enum(ROLES as [UserRole, ...UserRole[]])
const passwordSchema = z.string().min(8, 'Minimal 8 karakter')

const ROLE_HINT: Record<UserRole, string> = {
  owner: 'Semua fitur, termasuk dashboard, harga, dan akun',
  cashier: 'Order, pembayaran, pelanggan, pengeluaran',
  technician: 'Hanya antrean & ubah status barang',
}

function RoleSelect({ id, register, disabled }: { id: string; register: object; disabled?: boolean }) {
  return (
    <select id={id} className={inputClass} disabled={disabled} {...register}>
      {ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABEL[r]} — {ROLE_HINT[r]}
        </option>
      ))}
    </select>
  )
}

/** Input password + tombol buat acak (password ditampilkan agar bisa diberikan ke staf). */
function PasswordInput({ id, register, onGenerate }: { id: string; register: object; onGenerate: () => void }) {
  return (
    <div className="flex gap-2">
      <input id={id} type="text" autoComplete="new-password" spellCheck={false} className={`${inputClass} font-mono`} {...register} />
      <Button variant="secondary" className="shrink-0" onClick={onGenerate}>
        Acak
      </Button>
    </div>
  )
}

function Actions({ submitting, onCancel, label = 'Simpan' }: { submitting: boolean; onCancel: () => void; label?: string }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="secondary" onClick={onCancel}>
        Batal
      </Button>
      <Button type="submit" disabled={submitting}>
        {submitting ? 'Menyimpan…' : label}
      </Button>
    </div>
  )
}

// ---------- Tambah akun ----------
const createSchema = z.object({
  full_name: z.string().trim().min(1, 'Nama wajib diisi'),
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  role: roleEnum,
  password: passwordSchema,
})

export function CreateStaffForm(props: { submitting: boolean; onSubmit: (v: NewStaff) => void; onCancel: () => void }) {
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<NewStaff>({
    resolver: zodResolver(createSchema),
    defaultValues: { full_name: '', email: '', role: 'cashier', password: generatePassword() },
  })
  return (
    <form onSubmit={handleSubmit(props.onSubmit)} noValidate className="space-y-4">
      <Field id="full_name" label="Nama" error={errors.full_name?.message}>
        <input id="full_name" className={inputClass} aria-invalid={!!errors.full_name} {...register('full_name')} />
      </Field>
      <Field
        id="email"
        label="Email (untuk login)"
        error={errors.email?.message}
        hint="Tidak harus email aktif, cukup unik. Contoh: andi@namatoko.id"
      >
        <input id="email" type="email" autoComplete="off" className={inputClass} aria-invalid={!!errors.email} {...register('email')} />
      </Field>
      <Field id="role" label="Role">
        <RoleSelect id="role" register={register('role')} />
      </Field>
      <Field id="password" label="Password awal" error={errors.password?.message} hint="Catat lalu berikan ke staf.">
        <PasswordInput
          id="password"
          register={register('password')}
          onGenerate={() => setValue('password', generatePassword(), { shouldValidate: true })}
        />
      </Field>
      <Actions submitting={props.submitting} onCancel={props.onCancel} label="Buat akun" />
    </form>
  )
}

// ---------- Ubah nama / role / status ----------
const editSchema = z.object({
  full_name: z.string().trim().min(1, 'Nama wajib diisi'),
  role: roleEnum,
  is_active: z.boolean(),
})
type EditValues = z.infer<typeof editSchema>

export function EditStaffForm(props: {
  staff: Staff
  isSelf: boolean
  submitting: boolean
  onSubmit: (v: EditValues) => void
  onCancel: () => void
}) {
  const { staff, isSelf } = props
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: { full_name: staff.full_name, role: staff.role, is_active: staff.is_active },
  })
  return (
    <form onSubmit={handleSubmit(props.onSubmit)} noValidate className="space-y-4">
      <p className="text-sm text-slate-500">{staff.email}</p>
      <Field id="edit_name" label="Nama" error={errors.full_name?.message}>
        <input id="edit_name" className={inputClass} aria-invalid={!!errors.full_name} {...register('full_name')} />
      </Field>
      <Field id="edit_role" label="Role" hint={isSelf ? 'Role akun sendiri tidak bisa diubah.' : undefined}>
        <RoleSelect id="edit_role" register={register('role')} disabled={isSelf} />
      </Field>
      <label className={`flex items-start gap-2 text-sm text-slate-700 ${isSelf ? 'opacity-50' : ''}`}>
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" disabled={isSelf} {...register('is_active')} />
        <span>
          Aktif
          <span className="block text-xs text-slate-500">Akun nonaktif tidak bisa membuka data toko sama sekali.</span>
        </span>
      </label>
      <Actions submitting={props.submitting} onCancel={props.onCancel} />
    </form>
  )
}

// ---------- Reset password ----------
export function ResetPasswordForm(props: { staff: Staff; submitting: boolean; onSubmit: (password: string) => void; onCancel: () => void }) {
  const [initial] = useState(generatePassword)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<{ password: string }>({
    resolver: zodResolver(z.object({ password: passwordSchema })),
    defaultValues: { password: initial },
  })
  return (
    <form onSubmit={handleSubmit((v) => props.onSubmit(v.password))} noValidate className="space-y-4">
      <p className="text-sm">
        Password lama <b>{props.staff.full_name}</b> ({props.staff.email}) tidak berlaku lagi setelah ini.
      </p>
      <Field id="new_password" label="Password baru" error={errors.password?.message} hint="Catat lalu berikan ke staf.">
        <PasswordInput
          id="new_password"
          register={register('password')}
          onGenerate={() => setValue('password', generatePassword(), { shouldValidate: true })}
        />
      </Field>
      <Actions submitting={props.submitting} onCancel={props.onCancel} label="Ganti password" />
    </form>
  )
}
