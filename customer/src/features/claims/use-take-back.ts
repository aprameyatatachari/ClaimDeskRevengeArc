import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'

import { draftFromAnswers, type ReopenedClaim } from '@/features/filing/reopen'
import { storeDraft } from '@/features/filing/use-draft'

import { claimKeys, fetchPhotoFiles, takeBackClaim } from './api'
import type { ClaimDetail } from './types'

/**
 * Take a just-filed claim back: the server withdraws it, its answers become this device's
 * draft, its photos are downloaded again, and the filing form opens on "Check and send".
 */
export function useTakeBack(claim: ClaimDetail) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: async () => {
      // Fetch the photos first: once the claim is taken back, a failure here would strand them.
      const photos = await fetchPhotoFiles(claim.photos)
      const { claim: withdrawn, draft } = await takeBackClaim(claim.claim_id)
      return { withdrawn, draft, photos }
    },
    onSuccess: ({ withdrawn, draft, photos }) => {
      queryClient.setQueryData(claimKeys.detail(claim.claim_id), withdrawn)
      void queryClient.invalidateQueries({ queryKey: claimKeys.all, exact: true })
      storeDraft(claim.policy_no, draftFromAnswers(draft))
      const reopened: ReopenedClaim = { takenBackFrom: claim.claim_id, photos }
      navigate('/claims/new', { state: { reopened } })
    },
  })
}
