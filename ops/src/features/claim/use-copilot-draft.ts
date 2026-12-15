import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useReviewOutcome, type Recommendation } from '@/features/copilot'

import type { ActionForm } from './action-form'
import { opsClaimKey } from './api'
import { formFromRecommendation, outcomeOfSave } from './copilot-draft'

type Draft = { conversationId: string; form: ActionForm }

/**
 * Connects the copilot to the action panel: "use" fills the panel, saving records
 * whether the reviewer applied it as it was or edited it, "dismiss" records that too.
 */
export function useCopilotDraft(claimId: string, canDecide: boolean) {
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<Draft | null>(null)
  const refreshClaim = useCallback(
    () => void queryClient.invalidateQueries({ queryKey: opsClaimKey(claimId) }),
    [queryClient, claimId],
  )
  const outcome = useReviewOutcome(claimId, refreshClaim)

  const use = (conversationId: string, recommendation: Recommendation) => {
    setDraft({ conversationId, form: formFromRecommendation(recommendation, canDecide) })
    // The panel remounts with the draft; bring it into view on narrower screens.
    requestAnimationFrame(() =>
      document.getElementById('action-title')?.scrollIntoView({ block: 'start' }),
    )
  }
  const dismiss = (conversationId: string) => {
    setDraft(null)
    outcome.mutate({ conversationId, outcome: 'dismissed' })
  }
  const onSaved = (saved: ActionForm) => {
    if (!draft) return
    outcome.mutate({
      conversationId: draft.conversationId,
      outcome: outcomeOfSave(draft.form, saved),
    })
    setDraft(null)
  }
  return { draft, refreshClaim, isOutcomePending: outcome.isPending, use, dismiss, onSaved }
}
