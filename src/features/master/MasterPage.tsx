import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { CustomersTab } from './CustomersTab'
import { ServicesTab } from './ServicesTab'
import { SegmentedTabs } from '../../components/ui/SegmentedTabs'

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
      <SegmentedTabs
        className="mb-4"
        options={TABS.map((t) => ({ value: t.id, label: t.label }))}
        value={tab}
        onChange={(id) => setParams({ tab: id }, { replace: true })}
      />
      {tab === 'layanan' ? <ServicesTab canEdit={profile?.role === 'owner'} /> : <CustomersTab />}
    </div>
  )
}
