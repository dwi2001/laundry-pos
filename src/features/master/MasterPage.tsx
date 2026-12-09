import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { CustomersTab } from './CustomersTab'
import { ServicesTab } from './ServicesTab'

const TABS = [
  { id: 'layanan', label: 'Layanan & Harga' },
  { id: 'pelanggan', label: 'Pelanggan' },
] as const
type TabId = (typeof TABS)[number]['id']

export default function MasterPage() {
  const { profile } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab: TabId = params.get('tab') === 'pelanggan' ? 'pelanggan' : 'layanan'

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-3 text-xl font-semibold">Master Data</h1>
      <div role="tablist" className="mb-4 flex gap-1 rounded-xl bg-slate-200/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setParams({ tab: t.id }, { replace: true })}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium ${
              tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'layanan' ? <ServicesTab canEdit={profile?.role === 'owner'} /> : <CustomersTab />}
    </div>
  )
}
