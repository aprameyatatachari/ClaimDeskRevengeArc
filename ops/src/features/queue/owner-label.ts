import type { QueueRow } from './types'

/** Who the queue is waiting on, in the desk's own terms. */
export const OWNER_LABEL: Record<QueueRow['next_action_owner'], string> = {
  customer: 'Customer',
  ops: 'Claims team',
  garage: 'Garage',
  none: 'Nobody',
}
