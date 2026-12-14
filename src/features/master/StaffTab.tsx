import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createStaff, listStaff, resetStaffPassword, updateStaff, type NewStaff, type Staff } from '../../api/staff'
import type { UserRole } from '../../api/auth'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { InfoList } from '../../components/ui/InfoList'
import { Loading } from '../../components/ui/Loading'
import { Modal } from '../../components/ui/Modal'
import { ResultModal } from '../../components/ui/ResultModal'
import { errorResult, okResult, type ResultState } from '../../components/ui/result'
import { formatDateTime } from '../../lib/format'
import { ROLE_LABEL } from '../auth/roles'
import { CreateStaffForm, EditStaffForm, ResetPasswordForm } from './StaffForms'

const ROLE_TONE: Record<UserRole, string> = {
  owner: 'bg-brand/10 text-brand',
  cashier: 'bg-sky-100 text-sky-800',
  technician: 'bg-violet-100 text-violet-800',
}

type Dialog = { kind: 'create' } | { kind: 'edit'; staff: Staff } | { kind: 'reset'; staff: Staff }

/** Kredensial untuk diberikan ke staf (ditampilkan sekali di modal hasil). */
function Credentials({ email, password }: { email: string; password: string }) {
  return (
    <InfoList
      className="rounded-lg bg-white/70 p-2 text-slate-800"
      items={[
        { label: 'Email', value: <span className="font-mono select-all">{email}</span> },
        { label: 'Password', value: <span className="font-mono select-all">{password}</span> },
      ]}
    />
  )
}

export function StaffTab({ selfId }: { selfId: string }) {
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [result, setResult] = useState<ResultState | null>(null)
  const { data, isPending, error } = useQuery({ queryKey: ['staff'], queryFn: listStaff })

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['staff'] })
  const close = () => setDialog(null)

  const create = useMutation({
    mutationFn: (v: NewStaff) => createStaff(v),
    onSuccess: ({ message }, v) => {
      refresh()
      close()
      setResult({ ...okResult(message, <Credentials email={v.email.trim().toLowerCase()} password={v.password} />), closeLabel: 'Sudah dicatat' })
    },
    onError: (err) => setResult(errorResult(err)),
  })
  const edit = useMutation({
    mutationFn: ({ id, ...v }: { id: string; full_name: string; role: UserRole; is_active: boolean }) => updateStaff(id, v),
    onSuccess: ({ message }) => {
      refresh()
      close()
      setResult(okResult(message))
    },
    onError: (err) => setResult(errorResult(err)),
  })
  const reset = useMutation({
    mutationFn: ({ staff, password }: { staff: Staff; password: string }) => resetStaffPassword(staff.id, password),
    onSuccess: ({ message }, { staff, password }) => {
      close()
      setResult({ ...okResult(message, <Credentials email={staff.email} password={password} />), closeLabel: 'Sudah dicatat' })
    },
    onError: (err) => setResult(errorResult(err)),
  })

  return (
    <section>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Akun karyawan yang bisa login ke aplikasi.</p>
        <Button onClick={() => setDialog({ kind: 'create' })}>+ Akun</Button>
      </div>

      {error && <Alert>{error.message}</Alert>}
      {isPending && <Loading />}

      <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {data?.map((s) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 ${s.is_active ? '' : 'bg-slate-50'}`}>
            <div className="min-w-0 flex-1">
              <p className={`flex flex-wrap items-center gap-2 font-medium ${s.is_active ? '' : 'text-slate-400'}`}>
                {s.full_name}
                {s.id === selfId && <span className="text-xs font-normal text-slate-500">(Anda)</span>}
                <Badge tone={ROLE_TONE[s.role]}>{ROLE_LABEL[s.role]}</Badge>
                {!s.is_active && <Badge tone="bg-red-100 text-red-700">Nonaktif</Badge>}
              </p>
              <p className="truncate text-xs text-slate-500">
                {s.email} · {s.last_sign_in_at ? `login terakhir ${formatDateTime(s.last_sign_in_at)}` : 'belum pernah login'}
              </p>
            </div>
            <div className="flex shrink-0">
              <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'edit', staff: s })}>
                Ubah
              </Button>
              {s.id !== selfId && (
                <Button variant="ghost" size="sm" onClick={() => setDialog({ kind: 'reset', staff: s })}>
                  Reset password
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal open={dialog?.kind === 'create'} title="Tambah akun" onClose={close}>
        {dialog?.kind === 'create' && <CreateStaffForm submitting={create.isPending} onSubmit={(v) => create.mutate(v)} onCancel={close} />}
      </Modal>
      <Modal open={dialog?.kind === 'edit'} title="Ubah akun" onClose={close}>
        {dialog?.kind === 'edit' && (
          <EditStaffForm
            key={dialog.staff.id}
            staff={dialog.staff}
            isSelf={dialog.staff.id === selfId}
            submitting={edit.isPending}
            onSubmit={(v) => edit.mutate({ id: dialog.staff.id, ...v })}
            onCancel={close}
          />
        )}
      </Modal>
      <Modal open={dialog?.kind === 'reset'} title="Reset password" onClose={close}>
        {dialog?.kind === 'reset' && (
          <ResetPasswordForm
            key={dialog.staff.id}
            staff={dialog.staff}
            submitting={reset.isPending}
            onSubmit={(password) => reset.mutate({ staff: dialog.staff, password })}
            onCancel={close}
          />
        )}
      </Modal>
      <ResultModal result={result} onClose={() => setResult(null)} />
    </section>
  )
}
