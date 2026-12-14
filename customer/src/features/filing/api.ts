import type { ClaimType, EstimateLine, Garage, Payout } from '@claimdesk/shared/api-types'
import { apiFetch } from '@claimdesk/shared/http'

import type { ClaimDetail } from '@/features/claims/types'

import { toClaimPayload, type ClaimDraft } from './draft'

export type EstimatePreview = {
  payout: Payout
  ncb_at_stake_inr: number
  ncb_advisory: boolean
  policy_active: boolean
}

export type Meta = {
  claim_types: ClaimType[]
  required_documents: Record<ClaimType, string[]>
  document_names: Record<string, string>
  part_types: string[]
}

export function fetchGarages(): Promise<Garage[]> {
  return apiFetch('/api/garages')
}

export function fetchMeta(): Promise<Meta> {
  return apiFetch('/api/meta')
}

export function previewEstimate(body: {
  claim_type: ClaimType
  incident_date: string
  estimate: EstimateLine[]
}): Promise<EstimatePreview> {
  return apiFetch('/api/customer/estimate-preview', { method: 'POST', body: JSON.stringify(body) })
}

/**
 * File the claim and its photos in one request, so nothing is half-saved.
 * `ncbAcknowledged` says the customer already chose to claim despite losing the no-claim bonus.
 */
export function fileClaim(
  draft: ClaimDraft,
  photos: File[],
  { ncbAcknowledged }: { ncbAcknowledged: boolean },
): Promise<ClaimDetail> {
  const form = new FormData()
  form.append(
    'claim',
    JSON.stringify({ ...toClaimPayload(draft), ncb_acknowledged: ncbAcknowledged }),
  )
  photos.forEach((photo) => form.append('files', photo))
  return apiFetch('/api/customer/claims', { method: 'POST', body: form })
}
