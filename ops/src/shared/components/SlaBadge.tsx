import { useState, type CSSProperties } from 'react'
import { formatRelative } from '@claimdesk/shared/format'

import { fuseBurnt } from '@/shared/lib/sla-fuse'

import type { QueueRow } from '@/features/queue/types'

const LABEL = { ok: 'On track', due_soon: 'Due soon', breached: 'Breached', none: '' }

type Props = { sla: QueueRow['sla']; now?: Date; style?: CSSProperties }

/**
 * Time left on the SLA clock for this claim's current status, with a thin meter underneath
 * showing how much of the window is used. The words carry the state, not the colour alone.
 */
export function SlaBadge({ sla, now, style }: Props) {
  // Without the queue's clock, measure from when the badge first showed.
  const [shownAt] = useState(() => new Date())
  if (sla.state === 'none') return <span className="text-graphite text-xs">—</span>
  const burnt = fuseBurnt(sla, now ?? shownAt)
  return (
    <span className="sla-badge" data-state={sla.state} style={style}>
      <span className="sla-label">{LABEL[sla.state]}</span>
      {sla.deadline ? (
        <span className="sla-when tabular">{formatRelative(sla.deadline, now)}</span>
      ) : null}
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
