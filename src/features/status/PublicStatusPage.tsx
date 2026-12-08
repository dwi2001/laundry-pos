import { useParams } from 'react-router'
import { Placeholder } from '../../components/Placeholder'

export default function PublicStatusPage() {
  const { token } = useParams()
  return (
    <div className="p-4">
      <Placeholder
        title="Status Pesanan"
        note={`Halaman publik untuk pelanggan (token: ${token}) — RPC get_public_status, Tahap 4.`}
      />
    </div>
  )
}
