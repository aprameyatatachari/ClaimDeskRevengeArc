import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { agentsStatusKey, fetchAgentsStatus } from '@claimdesk/shared/agents'

import {
  askFollowUp,
  copilotKey,
  fetchLatestReview,
  recordOutcome,
  startReview,
  type CopilotReview,
  type ReviewOutcome,
} from './api'

/**
 * The copilot's state for one claim: whether it is switched on, its latest review, and
 * actions to start a review or ask a follow-up. `onClaimChanged` runs when a review adds
 * to the claim's audit trail, so the caller can refresh the claim.
 */
export function useCopilot(claimId: string, onClaimChanged: () => void) {
  const queryClient = useQueryClient()
  const status = useQuery({
    queryKey: agentsStatusKey,
    queryFn: fetchAgentsStatus,
    staleTime: Infinity,
  })
  const isEnabled = status.data?.enabled === true
  const latest = useQuery({
    queryKey: copilotKey(claimId),
    queryFn: () => fetchLatestReview(claimId),
    enabled: isEnabled,
  })
  const store = (review: CopilotReview) => queryClient.setQueryData(copilotKey(claimId), review)

  const review = useMutation({
    mutationFn: (instruction: string) => startReview(claimId, instruction),
    onSuccess: (result) => {
      store(result)
      onClaimChanged()
    },
  })
  const followUp = useMutation({
    mutationFn: ({ conversationId, message }: { conversationId: string; message: string }) =>
      askFollowUp(conversationId, message),
    onSuccess: store,
  })
  return { status, isEnabled, latest, review, followUp }
}

/** Record what the reviewer did with a recommendation, and refresh what depends on it. */
export function useReviewOutcome(claimId: string, onClaimChanged: () => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ conversationId, outcome }: { conversationId: string; outcome: ReviewOutcome }) =>
      recordOutcome(conversationId, outcome),
    onSuccess: (result) => {
      queryClient.setQueryData(copilotKey(claimId), result)
      onClaimChanged()
    },
  })
}
