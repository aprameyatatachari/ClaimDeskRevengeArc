import type { ClaimStatus } from './api-types'

/**
 * The four status tones. Each has its own colour, icon and word, so a status
 * reads the same without colour.
 */
export type StatusTone = 'attention' | 'neutral' | 'approval' | 'error'

/** The word a screen reader and a colour-blind reader get alongside the icon. */
export const TONE_WORDS: Record<StatusTone, string> = {
  attention: 'Action needed',
  neutral: 'In progress',
  approval: 'Approved',
  error: 'Not paid',
}

/** The customer's view of a claim status, as the customer API names it. */
export type CustomerStatusKey =
  | 'needs_documents'
  | 'with_garage'
  | 'under_review'
  | 'decision_needed'
  | 'approved'
  | 'settled'
  | 'rejected'
  | 'closed'
  | 'withdrawn'

const CUSTOMER_TONES: Record<CustomerStatusKey, StatusTone> = {
  needs_documents: 'attention',
  decision_needed: 'attention',
  with_garage: 'neutral',
  under_review: 'neutral',
  closed: 'neutral',
  withdrawn: 'neutral',
  approved: 'approval',
  settled: 'approval',
  rejected: 'error',
}

// For staff, "attention" means a reviewer must act; waiting on others is neutral.
const STAFF_TONES: Record<ClaimStatus, StatusTone> = {
  MANUAL_REVIEW: 'attention',
  SENIOR_REVIEW: 'attention',
  REJECT_RECOMMENDED: 'attention',
  DOCS_PENDING: 'neutral',
  AWAITING_GARAGE_QUOTE: 'neutral',
  CUSTOMER_CONFIRMATION_PENDING: 'neutral',
  AUTO_CLOSED: 'neutral',
  WITHDRAWN: 'neutral',
  FAST_TRACK_APPROVED: 'approval',
  APPROVED: 'approval',
  SETTLED: 'approval',
  REJECTED: 'error',
}

/** The tone a customer-facing status is shown in, on both apps. */
export function customerStatusTone(status: CustomerStatusKey): StatusTone {
  return CUSTOMER_TONES[status]
}

/** The tone a staff status is shown in: attention means a reviewer must act. */
export function staffStatusTone(status: ClaimStatus): StatusTone {
  return STAFF_TONES[status]
}
