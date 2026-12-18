import { formatInr } from '@claimdesk/shared/format'

import type { ClaimSummary } from '../types'

/**
 * A claim's money in one line, saying which kind of figure it is. No estimate yet is
 * "to be confirmed", never ₹0; an approved amount is labelled as approved.
 */
export function ClaimAmount({ claim }: { claim: ClaimSummary }) {
  if (claim.approved_amount_inr != null)
    return (
      <span className="claim-amount" data-kind="approved">
        <span className="tabular">{formatInr(claim.approved_amount_inr)}</span>
        <span className="claim-amount-kind">Approved</span>
      </span>
    )
  if (claim.payout_pending || claim.estimated_payable_inr == null)
    return (
      <span className="claim-amount" data-kind="pending">
        <span>To be confirmed</span>
        <span className="claim-amount-kind">Payout</span>
      </span>
    )
  return (
    <span className="claim-amount" data-kind="estimate">
      <span className="tabular">{formatInr(claim.estimated_payable_inr)}</span>
      <span className="claim-amount-kind">Estimate</span>
    </span>
  )
}
