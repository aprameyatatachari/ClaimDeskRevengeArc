import type { ClaimStatus } from '@claimdesk/shared/api-types'

/** Who an open claim is waiting on, by the status it is in. */
export type WaitingParty = 'reviewer' | 'customer' | 'garage'

const WAITING_ON: Partial<Record<ClaimStatus, WaitingParty>> = {
  MANUAL_REVIEW: 'reviewer',
  SENIOR_REVIEW: 'reviewer',
  REJECT_RECOMMENDED: 'reviewer',
  DOCS_PENDING: 'customer',
  CUSTOMER_CONFIRMATION_PENDING: 'customer',
  AWAITING_GARAGE_QUOTE: 'garage',
}

export const WAITING_LABELS: Record<WaitingParty, string> = {
  reviewer: 'A reviewer',
  customer: 'The customer',
  garage: 'A partner garage',
}

/**
 * Open claims grouped by who has to move next, largest first. Statuses with no one to wait
 * on (approved, settled, closed) are left out.
 */
export function workWaiting(byStatus: Record<string, number>) {
  const totals: Record<WaitingParty, number> = { reviewer: 0, customer: 0, garage: 0 }
  for (const [status, count] of Object.entries(byStatus)) {
    const party = WAITING_ON[status as ClaimStatus]
    if (party) totals[party] += count
  }
  return (Object.keys(totals) as WaitingParty[])
    .map((party) => ({ party, label: WAITING_LABELS[party], value: totals[party] }))
    .sort((a, b) => b.value - a.value)
}
