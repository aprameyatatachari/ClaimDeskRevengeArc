import { apiFetch } from '@claimdesk/shared/http'

import type { OutboxMessage } from '@/features/claim/types'

export const OUTBOX_LIMIT = 200

export function fetchOutbox(): Promise<Required<OutboxMessage>[]> {
  return apiFetch(`/api/ops/notifications?limit=${OUTBOX_LIMIT}`)
}
