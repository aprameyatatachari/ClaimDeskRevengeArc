import type { QueueRow } from '@/features/queue/types'

const MS_PER_HOUR = 3_600_000

/**
 * How much of a claim's SLA window has burnt away, from 0 (just entered its
 * status) to 1 (deadline reached or passed). Null when the status has no clock.
 */
export function fuseBurnt(sla: QueueRow['sla'], now: Date): number | null {
  if (sla.state === 'none') return null
  if (sla.state === 'breached') return 1
  if (!sla.deadline) return null
  const hoursLeft = (new Date(sla.deadline).getTime() - now.getTime()) / MS_PER_HOUR
  if (hoursLeft <= 0) return 1
  const window = sla.hours_in_status + hoursLeft
  if (window <= 0) return 0
  return Math.min(1, Math.max(0, sla.hours_in_status / window))
}
