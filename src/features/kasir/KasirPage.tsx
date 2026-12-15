import { useCallback, useState } from 'react'
import type { OrderSummary } from '../../api/orders'
import type { RpcResult } from '../../api/rpc'
import { Toast } from '../../components/ui/Toast'
import { OrderForm } from './OrderForm'
import { orderToast } from './orderToast'
import { OrderSuccess } from './OrderSuccess'

export default function KasirPage() {
  const [created, setCreated] = useState<RpcResult<OrderSummary> | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [toast, setToast] = useState<{ tone: 'success' | 'error'; message: string } | null>(null)
  const clearToast = useCallback(() => setToast(null), [])

  return (
    <div className="mx-auto max-w-3xl">
      {created ? (
        <OrderSuccess
          result={created}
          onNew={() => {
            setCreated(null)
            setFormKey((k) => k + 1)
          }}
        />
      ) : (
        <>
          <h1 className="mb-3 text-xl font-semibold">Order Baru</h1>
          <OrderForm
            key={formKey}
            onCreated={(result, photos) => {
              setCreated(result)
              setToast(orderToast(result, photos))
            }}
            onFailed={(message) => setToast({ tone: 'error', message })}
          />
        </>
      )}
      <Toast message={toast?.message ?? null} tone={toast?.tone} onDone={clearToast} />
    </div>
  )
}
