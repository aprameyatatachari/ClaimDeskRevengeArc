import type { Recommendation, ReviewOutcome } from '@/features/copilot'

import { formatInr } from '@claimdesk/shared/format'

import type { ActionForm } from './action-form'
import { SENIOR_ONLY_STATUSES } from './escalation-tags'

/**
 * The action panel form, filled in from the copilot's recommendation.
 *
 * Someone who can't decide (ops) gets an escalation instead of an approval or rejection,
 * tagged with what the copilot suggested, and no customer message: the senior writes that.
 */
export function formFromRecommendation(
  recommendation: Recommendation,
  canDecide: boolean,
): ActionForm {
  const clauses = recommendation.clause_refs.join(', ')
  const fallbackNote = `Following the copilot's recommendation${clauses ? ` (${clauses})` : ''}.`
  const form: ActionForm = {
    status: recommendation.status,
    approvedAmount: recommendation.approved_amount_inr
      ? String(recommendation.approved_amount_inr)
      : '',
    requestedDocuments: [...recommendation.requested_documents],
    publicMessage: recommendation.customer_message,
    internalNote: recommendation.internal_note || fallbackNote,
    escalationTag: '',
  }
  if (canDecide || !SENIOR_ONLY_STATUSES.has(recommendation.status)) return form
  const approving = recommendation.status === 'APPROVED'
  const suggested = approving
    ? `The copilot suggests approving ${formatInr(recommendation.approved_amount_inr ?? 0)}.`
    : 'The copilot suggests rejecting.'
  return {
    ...form,
    status: 'SENIOR_REVIEW',
    approvedAmount: '',
    publicMessage: '',
    escalationTag: approving ? 'READY_TO_APPROVE' : 'RECOMMEND_REJECTION',
    internalNote: `${suggested} ${form.internalNote}`,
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
    // Picking the escalation tag the copilot left open is filling in, not editing.
    (!draft.escalationTag || draft.escalationTag === saved.escalationTag) &&
    draft.internalNote.trim() === saved.internalNote.trim()
  return unchanged ? 'applied' : 'edited'
}
