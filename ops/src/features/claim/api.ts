import type { EstimateLine } from '@claimdesk/shared/api-types'
import { apiFetch } from '@claimdesk/shared/http'

import type { OpsClaim, OpsUpdate } from './types'

export const opsClaimKey = (claimId: string) => ['ops-claim', claimId] as const

export function fetchOpsClaim(claimId: string): Promise<OpsClaim> {
  return apiFetch(`/api/ops/claims/${encodeURIComponent(claimId)}`)
}

export function updateOpsClaim(claimId: string, update: OpsUpdate): Promise<OpsClaim> {
  return apiFetch(`/api/ops/claims/${encodeURIComponent(claimId)}`, {
    method: 'PATCH',
    body: JSON.stringify(update),
  })
}

/** Enter the partner garage's quotation for a cashless claim; the rules run again. */
export function addGarageQuote(claimId: string, estimate: EstimateLine[]): Promise<OpsClaim> {
  return apiFetch(`/api/ops/claims/${encodeURIComponent(claimId)}/garage-quote`, {
    method: 'POST',
    body: JSON.stringify({ estimate }),
  })
}
