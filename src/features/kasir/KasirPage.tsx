import { useState } from 'react'
import type { OrderSummary } from '../../api/orders'
import { OrderForm } from './OrderForm'
import { OrderSuccess } from './OrderSuccess'

export default function KasirPage() {
  const [created, setCreated] = useState<OrderSummary | null>(null)
  const [formKey, setFormKey] = useState(0)

  return (
    <div className="mx-auto max-w-3xl">
      {created ? (
        <OrderSuccess
          order={created}
          onNew={() => {
            setCreated(null)
            setFormKey((k) => k + 1)
          }}
        />
      ) : (
        <>
          <h1 className="mb-3 text-xl font-semibold">Order Baru</h1>
          <OrderForm key={formKey} onCreated={setCreated} />
        </>
      )}
    </div>
  )
}
