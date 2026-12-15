/**
 * Why a claim goes to senior review. Mirrors `EscalationTag` in
 * backend/app/features/claims/escalation.py; the API refuses any other value.
 */
export const ESCALATION_TAGS = [
  { value: 'READY_TO_APPROVE', label: 'Checked and ready to approve' },
  { value: 'RECOMMEND_REJECTION', label: 'Recommend rejection' },
  { value: 'HIGH_VALUE', label: 'High value or total loss' },
  { value: 'SUSPECTED_FRAUD', label: 'Suspected fraud' },
  { value: 'COVERAGE_QUESTION', label: 'Policy or coverage question' },
  { value: 'OTHER', label: 'Other (explained in the note)' },
] as const

export type EscalationTag = (typeof ESCALATION_TAGS)[number]['value']

/** Statuses only senior ops and admins may set. */
export const SENIOR_ONLY_STATUSES = new Set(['APPROVED', 'REJECTED', 'SETTLED'])
