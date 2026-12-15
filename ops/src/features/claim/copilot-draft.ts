import type { Recommendation, ReviewOutcome } from '@/features/copilot'

import type { ActionForm } from './action-form'

/** The action panel form, filled in from the copilot's recommendation. */
export function formFromRecommendation(recommendation: Recommendation): ActionForm {
  const clauses = recommendation.clause_refs.join(', ')
  const fallbackNote = `Following the copilot's recommendation${clauses ? ` (${clauses})` : ''}.`
  return {
    status: recommendation.status,
    approvedAmount: recommendation.approved_amount_inr
      ? String(recommendation.approved_amount_inr)
      : '',
    requestedDocuments: [...recommendation.requested_documents],
    publicMessage: recommendation.customer_message,
    internalNote: recommendation.internal_note || fallbackNote,
  }
}

/** Whether the reviewer saved the copilot's draft as it was, or changed it first. */
export function outcomeOfSave(draft: ActionForm, saved: ActionForm): ReviewOutcome {
  const sameDocuments =
    [...draft.requestedDocuments].sort().join() === [...saved.requestedDocuments].sort().join()
  const unchanged =
    draft.status === saved.status &&
    draft.approvedAmount === saved.approvedAmount &&
    sameDocuments &&
    draft.publicMessage.trim() === saved.publicMessage.trim() &&
    draft.internalNote.trim() === saved.internalNote.trim()
  return unchanged ? 'applied' : 'edited'
}
