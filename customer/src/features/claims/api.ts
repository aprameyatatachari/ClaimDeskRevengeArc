import { apiFetch } from '@claimdesk/shared/http'

import type { ClaimDetail, ClaimSummary } from './types'

export const claimKeys = {
  all: ['claims'] as const,
  detail: (claimId: string) => ['claims', claimId] as const,
}

export function fetchMyClaims(): Promise<ClaimSummary[]> {
  return apiFetch('/api/customer/claims')
}

export function fetchClaim(claimId: string): Promise<ClaimDetail> {
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}`)
}

export function uploadPhotos(claimId: string, files: File[]): Promise<ClaimDetail> {
  const form = new FormData()
  files.forEach((file) => form.append('files', file))
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}/photos`, {
    method: 'POST',
    body: form,
  })
}

export function addDocuments(claimId: string, documents: string[]): Promise<ClaimDetail> {
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}/documents`, {
    method: 'POST',
    body: JSON.stringify({ documents }),
  })
}

export function decideNcb(claimId: string, choice: 'proceed' | 'withdraw'): Promise<ClaimDetail> {
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}/ncb-decision`, {
    method: 'POST',
    body: JSON.stringify({ choice }),
  })
}

export function withdrawClaim(claimId: string): Promise<ClaimDetail> {
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}/withdraw`, {
    method: 'POST',
  })
}
