import { formatRelative } from '@claimdesk/shared/format'

import { cn } from '@/shared/lib/utils'

import type { QueueRow } from '@/features/queue/types'

const LABEL = { ok: 'On track', due_soon: 'Due soon', breached: 'Breached', none: '' }
const TONE = {
  ok: 'text-graphite',
  due_soon: 'bg-marker text-ink',
  breached: 'bg-alarm text-paper',
  none: '',
}

/** Time left on the SLA clock for this claim's current status. */
export function SlaBadge({ sla, now }: { sla: QueueRow['sla']; now?: Date }) {
  if (sla.state === 'none') return <span className="text-graphite text-xs">—</span>
  return (
    <span
      className={cn('inline-flex flex-col px-1.5 py-0.5 text-xs leading-tight', TONE[sla.state])}
    >
      <span className="font-bold">{LABEL[sla.state]}</span>
      {sla.deadline ? <span className="tabular">{formatRelative(sla.deadline, now)}</span> : null}
    </span>
  )
}
