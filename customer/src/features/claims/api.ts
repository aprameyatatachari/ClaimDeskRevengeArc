import type { Photo } from '@claimdesk/shared/api-types'
import { apiFetch } from '@claimdesk/shared/http'

import type { ClaimAnswers } from '@/features/filing/reopen'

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

export function rateClaim(claimId: string, score: number, comment: string): Promise<ClaimDetail> {
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}/rating`, {
    method: 'PUT',
    body: JSON.stringify({ score, comment }),
  })
}

/** Where the claim downloads from as a PDF; a plain link, so the browser saves the file. */
export function claimPdfUrl(claimId: string): string {
  return `/api/customer/claims/${encodeURIComponent(claimId)}/pdf`
}

export type TakenBack = { claim: ClaimDetail; draft: ClaimAnswers }

export function takeBackClaim(claimId: string): Promise<TakenBack> {
  return apiFetch(`/api/customer/claims/${encodeURIComponent(claimId)}/take-back`, {
    method: 'POST',
  })
}

/** Download a claim's photos again as files, so a reopened claim can send them with it. */
export async function fetchPhotoFiles(photos: Photo[]): Promise<File[]> {
  return Promise.all(
    photos.map(async (photo) => {
      const response = await fetch(photo.url, { credentials: 'include' })
      if (!response.ok) throw new Error(`We couldn't reload the photo ${photo.filename}.`)
      const blob = await response.blob()
      return new File([blob], photo.filename, { type: photo.media_type })
    }),
  )
}
