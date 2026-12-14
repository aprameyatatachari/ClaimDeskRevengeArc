import { apiFetch } from '@claimdesk/shared/http'

import type { QueueQuery, QueueResponse } from './types'

/** Query-string params for the queue, leaving out filters that are not set. */
export function toSearchParams(query: QueueQuery): URLSearchParams {
  const params = new URLSearchParams({ view: query.view, sort: query.sort, order: query.order })
  const optional = {
    q: query.q.trim(),
    status: query.status,
    claim_type: query.claimType,
    flag: query.flag,
    network: query.network,
  }
  Object.entries(optional).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  return params
}

export function fetchQueue(query: QueueQuery): Promise<QueueResponse> {
  return apiFetch(`/api/ops/claims?${toSearchParams(query).toString()}`)
}
