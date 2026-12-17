import { useQueryClient } from '@tanstack/react-query'

import type { QueueResponse, QueueRow } from '@/features/queue/types'

/** The claim's row from any queue result already loaded, so its page can show the header at once. */
export function useQueuedClaim(claimId: string): QueueRow | undefined {
  const queryClient = useQueryClient()
  for (const [, result] of queryClient.getQueriesData<QueueResponse>({ queryKey: ['queue'] })) {
    const row = result?.claims.find((claim) => claim.claim_id === claimId)
    if (row) return row
  }
  return undefined
}
