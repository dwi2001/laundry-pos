import type { UserRole } from '../../api/auth'
import type { QueueItem } from '../../api/queue'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { formatDate } from '../../lib/format'
import { actionsFor, dueState, type StatusAction } from './actions'

interface Props {
  item: QueueItem
  role: UserRole
  today: string
  busy: boolean
  onAction: (item: QueueItem, action: StatusAction) => void
}

export function QueueCard({ item, role, today, busy, onAction }: Props) {
  const due = dueState(item.order.estimated_done_on, item.status, today)
  const actions = actionsFor(item.status, role)
  const primary = actions.find((a) => a.tone === 'primary')
  const secondary = actions.filter((a) => a !== primary)

  return (
    <Card as="li" className={due === 'late' ? 'border-red-300' : ''}>
      <div className="flex items-start justify-between gap-2">
        <p className="font-mono text-lg font-semibold tracking-wide">{item.tag_code}</p>
        <div className="flex flex-wrap justify-end gap-1">
          {item.order.is_express && <Badge tone="bg-violet-100 text-violet-800">Express</Badge>}
          {due === 'late' && <Badge tone="bg-red-100 text-red-700">Terlambat</Badge>}
          {due === 'today' && <Badge tone="bg-amber-100 text-amber-800">Hari ini</Badge>}
        </div>
      </div>
      <p className="font-medium">{[item.item_type, item.brand, item.color, item.size].filter(Boolean).join(' · ')}</p>
      <p className="text-sm text-slate-600">{item.order_item_services.map((s) => s.service_name).join(', ')}</p>
      {item.initial_condition && <p className="mt-1 text-xs text-slate-500">Kondisi awal: {item.initial_condition}</p>}
      <p className="mt-1 text-xs text-slate-500">
        {item.order.customer?.name ?? '-'} · Estimasi {formatDate(item.order.estimated_done_on)}
      </p>

      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {primary && (
            <Button size="sm" disabled={busy} onClick={() => onAction(item, primary)} className="flex-1">
              {primary.label}
            </Button>
          )}
          {secondary.map((a) => (
            <Button
              key={a.to}
              size="sm"
              variant={a.tone === 'danger' ? 'ghost' : 'secondary'}
              disabled={busy}
              onClick={() => onAction(item, a)}
              className={a.tone === 'danger' ? 'text-red-600 hover:bg-red-50' : ''}
            >
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </Card>
  )
}
