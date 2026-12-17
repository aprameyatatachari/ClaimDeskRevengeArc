import { useState, type CSSProperties } from 'react'
import { formatRelative } from '@claimdesk/shared/format'

import { cn } from '@/shared/lib/utils'
import { fuseBurnt } from '@/shared/lib/sla-fuse'

import type { QueueRow } from '@/features/queue/types'

const LABEL = { ok: 'On track', due_soon: 'Due soon', breached: 'Breached', none: '' }
const TONE = {
  ok: 'text-graphite',
  due_soon: 'bg-marker text-ink',
  breached: 'bg-alarm text-paper',
  none: '',
}

type Props = { sla: QueueRow['sla']; now?: Date; style?: CSSProperties }

/**
 * Time left on the SLA clock for this claim's current status, with a fuse
 * underneath that burns down as the deadline gets closer.
 */
export function SlaBadge({ sla, now, style }: Props) {
  // Without the queue's clock, measure from when the badge first showed.
  const [shownAt] = useState(() => new Date())
  if (sla.state === 'none') return <span className="text-graphite text-xs">—</span>
  const burnt = fuseBurnt(sla, now ?? shownAt)
  return (
    <span className="sla-badge inline-flex flex-col gap-1" data-state={sla.state} style={style}>
      <span
        className={cn('inline-flex flex-col px-1.5 py-0.5 text-xs leading-tight', TONE[sla.state])}
      >
        <span className="font-bold">{LABEL[sla.state]}</span>
        {sla.deadline ? <span className="tabular">{formatRelative(sla.deadline, now)}</span> : null}
      </span>
      {burnt === null ? null : (
        <span
          className="sla-fuse"
          aria-hidden="true"
          style={{ '--burnt': burnt } as CSSProperties}
        />
      )}
    </span>
  )
}
