import type { StatusLog } from '../../api/orders'
import { formatDateTime } from '../../lib/format'
import { ITEM_STATUS_LABEL } from '../../lib/labels'
import { changedBy } from './history'

/** Timeline perubahan status satu barang, terbaru di atas. */
export function StatusHistory({ logs }: { logs: StatusLog[] }) {
  if (logs.length === 0) return null
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer font-medium text-brand">Riwayat status ({logs.length})</summary>
      <ol className="mt-2 space-y-2 border-l-2 border-slate-200 pl-3">
        {[...logs].reverse().map((log) => (
          <li key={log.id} className="relative">
            <span className="absolute top-1 -left-[17px] size-2 rounded-full bg-slate-400" aria-hidden />
            <p>
              <span className="font-medium text-slate-800">
                {log.from_status ? `${ITEM_STATUS_LABEL[log.from_status]} → ` : 'Diterima · '}
                {ITEM_STATUS_LABEL[log.to_status]}
              </span>
            </p>
            <p className="text-slate-500">
              {formatDateTime(log.changed_at)} · {changedBy(log)}
            </p>
            {log.note && <p className="text-slate-700">Alasan: {log.note}</p>}
          </li>
        ))}
      </ol>
    </details>
  )
}
