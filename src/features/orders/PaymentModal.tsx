import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { addPayment, METHOD_LABEL, type OrderSummary, type PaymentMethod } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { ResultModal, type ResultState } from '../../components/ui/ResultModal'
import { inputClass } from '../../components/ui/styles'
import { formatRupiah, parseAmount } from '../../lib/format'

interface Props {
  mode: 'pay' | 'refund' | null
  order: OrderSummary
  onClose: () => void
  onSaved: (result: RpcResult<OrderSummary>) => void
}

/** Catat DP tambahan / pelunasan / refund. Batas nominal & pesan ditentukan backend (add_payment). */
export function PaymentModal({ mode, order, onClose, onSaved }: Props) {
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [notes, setNotes] = useState('')
  const [failure, setFailure] = useState<ResultState | null>(null)
  const isRefund = mode === 'refund'

  const save = useMutation({
    mutationFn: () =>
      addPayment({ orderId: order.id!, amount: parseAmount(amount) || 0, method, isRefund, notes: notes.trim() || null }),
    onSuccess: (result) => {
      reset()
      onSaved(result)
    },
    onError: (err) => setFailure({ ok: false, message: err.message }),
  })

  function reset() {
    setAmount('')
    setMethod('cash')
    setNotes('')
  }

  const close = () => {
    reset()
    onClose()
  }

  return (
    <>
      <Modal open={mode !== null} title={isRefund ? 'Refund' : 'Tambah pembayaran'} onClose={close}>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
          noValidate
          className="space-y-4"
        >
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
            {order.order_number} · Total {formatRupiah(order.total)} · Dibayar {formatRupiah(order.paid)} ·{' '}
            <span className="font-medium">Sisa {formatRupiah(order.balance)}</span>
          </p>
          <Field id="pay-modal-amount" label={isRefund ? 'Nominal refund (Rp)' : 'Nominal (Rp)'}>
            <div className="flex gap-2">
              <input
                id="pay-modal-amount"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                autoFocus
                className={inputClass}
              />
              {!isRefund && (order.balance ?? 0) > 0 && (
                <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setAmount(String(order.balance))}>
                  Lunasi
                </Button>
              )}
            </div>
          </Field>
          <fieldset>
            <legend className="mb-1 block text-sm font-medium text-slate-700">Metode</legend>
            <div className="flex gap-2">
              {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
                <label
                  key={m}
                  className={`relative flex-1 cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-medium ${
                    method === m ? 'border-brand bg-brand/10 text-brand' : 'border-slate-300 text-slate-700'
                  }`}
                >
                  <input type="radio" name="pay-modal-method" value={m} checked={method === m} onChange={() => setMethod(m)} className="sr-only" />
                  {METHOD_LABEL[m]}
                </label>
              ))}
            </div>
          </fieldset>
          <Field id="pay-modal-notes" label={isRefund ? 'Alasan refund' : 'Catatan (opsional)'}>
            <input id="pay-modal-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={close}>
              Batal
            </Button>
            <Button type="submit" variant={isRefund ? 'danger' : 'primary'} disabled={save.isPending}>
              {save.isPending ? 'Menyimpan…' : isRefund ? 'Catat refund' : 'Simpan pembayaran'}
            </Button>
          </div>
        </form>
      </Modal>
      <ResultModal result={failure} onClose={() => setFailure(null)} />
    </>
  )
}
