import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { addDocuments, claimKeys, decideNcb, fetchClaim, uploadPhotos, withdrawClaim } from './api'
import type { ClaimDetail, ClaimSummary } from './types'

/** The claim's line from the claims list, if the list has been loaded. */
export function useClaimSummary(claimId: string): ClaimSummary | undefined {
  const queryClient = useQueryClient()
  return queryClient
    .getQueryData<ClaimSummary[]>(claimKeys.all)
    ?.find((claim) => claim.claim_id === claimId)
}

export function useClaim(claimId: string) {
  return useQuery({ queryKey: claimKeys.detail(claimId), queryFn: () => fetchClaim(claimId) })
}

/** Mutations that return the updated claim, written straight into the cache. */
export function useClaimActions(claimId: string) {
  const queryClient = useQueryClient()
  const onSuccess = (claim: ClaimDetail) => {
    queryClient.setQueryData(claimKeys.detail(claimId), claim)
    void queryClient.invalidateQueries({ queryKey: claimKeys.all, exact: true })
  }
  return {
    uploadPhotos: useMutation({
      mutationFn: (files: File[]) => uploadPhotos(claimId, files),
      onSuccess,
    }),
    addDocuments: useMutation({
      mutationFn: (docs: string[]) => addDocuments(claimId, docs),
      onSuccess,
    }),
    decideNcb: useMutation({
      mutationFn: (choice: 'proceed' | 'withdraw') => decideNcb(claimId, choice),
      onSuccess,
    }),
    withdraw: useMutation({ mutationFn: () => withdrawClaim(claimId), onSuccess }),
  }
}
