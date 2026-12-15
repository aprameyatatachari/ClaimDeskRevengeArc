import type { OpsUpdate } from './types'

/** What the ops person has entered in the action panel. */
export type ActionForm = {
  status: string
  approvedAmount: string
  requestedDocuments: string[]
  publicMessage: string
  internalNote: string
  /** Required when moving to SENIOR_REVIEW. */
  escalationTag: string
}

export const EMPTY_FORM: ActionForm = {
  status: '',
  approvedAmount: '',
  requestedDocuments: [],
  publicMessage: '',
  internalNote: '',
  escalationTag: '',
}

type Limits = { estimateInr: number; idvInr: number }

/** Problems that would make the API refuse the update, caught before sending. Mirrors D4.3–D4.4. */
export function actionProblems(form: ActionForm, limits: Limits): string[] {
  const problems: string[] = []
  const hasMessage = form.publicMessage.trim() || form.internalNote.trim()
  if (!form.status && !hasMessage) problems.push('Choose a new status or write a message or note.')
  if (form.status === 'DOCS_PENDING' && form.requestedDocuments.length === 0)
    problems.push('Pick the documents the customer needs to send.')
  if (form.status === 'REJECTED' && !form.publicMessage.trim())
    problems.push('Give the customer a reason for the rejection.')
  if (form.status === 'SENIOR_REVIEW' && !form.escalationTag)
    problems.push('Tag why the claim needs senior review.')
  if (
    form.status === 'SENIOR_REVIEW' &&
    form.escalationTag === 'OTHER' &&
    !form.internalNote.trim()
  )
    problems.push('Add an internal note explaining the escalation.')
  if (form.status === 'APPROVED') {
    const amount = Number(form.approvedAmount)
    if (!Number.isInteger(amount) || amount < 1)
      problems.push('Enter the approved amount in whole rupees.')
    else if (amount > limits.idvInr) problems.push('The amount is above the IDV.')
    else if (amount > limits.estimateInr && !form.internalNote.trim())
      problems.push('Add an internal note explaining an amount above the estimate.')
  }
  return problems
}

/** The PATCH body: only the fields that apply to the chosen status. */
export function toOpsUpdate(form: ActionForm): OpsUpdate {
  const update: OpsUpdate = {}
  if (form.status) update.status = form.status
  if (form.status === 'APPROVED') update.approved_amount_inr = Number(form.approvedAmount)
  if (form.status === 'DOCS_PENDING') update.requested_documents = form.requestedDocuments
  if (form.status === 'SENIOR_REVIEW') update.escalation_tag = form.escalationTag
  if (form.publicMessage.trim()) update.public_message = form.publicMessage.trim()
  if (form.internalNote.trim()) update.internal_note = form.internalNote.trim()
  return update
}
