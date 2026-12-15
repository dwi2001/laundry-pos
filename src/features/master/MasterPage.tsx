import { useSearchParams } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { CustomersTab } from './CustomersTab'
import { ServicesTab } from './ServicesTab'
import { StaffTab } from './StaffTab'
import { ImportTab } from '../import/ImportTab'
import { SegmentedTabs } from '../../components/ui/SegmentedTabs'

const TABS = [
  { id: 'layanan', label: 'Layanan & Harga', ownerOnly: false },
  { id: 'pelanggan', label: 'Pelanggan', ownerOnly: false },
  { id: 'pengguna', label: 'Pengguna', ownerOnly: true },
  { id: 'import', label: 'Import', ownerOnly: true },
] as const
type TabId = (typeof TABS)[number]['id']

export default function MasterPage() {
  const { profile } = useAuth()
  const isOwner = profile?.role === 'owner'
  const tabs = TABS.filter((t) => isOwner || !t.ownerOnly)
  const [params, setParams] = useSearchParams()
  const tab: TabId = tabs.find((t) => t.id === params.get('tab'))?.id ?? 'layanan'

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-3 text-xl font-semibold">Master Data</h1>
      <SegmentedTabs
        className="mb-4"
        options={tabs.map((t) => ({ value: t.id, label: t.label }))}
        value={tab}
        onChange={(id) => setParams({ tab: id }, { replace: true })}
      />
      {tab === 'layanan' && <ServicesTab canEdit={isOwner} />}
      {tab === 'pelanggan' && <CustomersTab />}
      {tab === 'pengguna' && profile && <StaffTab selfId={profile.id} />}
      {tab === 'import' && <ImportTab />}
    </div>
  )
}
