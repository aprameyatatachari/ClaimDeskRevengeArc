import type { AgentToolCall } from '@claimdesk/shared/agents'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'
import type { ClaimType } from '@claimdesk/shared/api-types'

function claimTypeLabel(value: unknown): string {
  return typeof value === 'string' && value in CLAIM_TYPE_LABELS
    ? CLAIM_TYPE_LABELS[value as ClaimType].toLowerCase()
    : 'this claim'
}

function payoutOf(call: AgentToolCall): number | null {
  const payout = call.result.payout as { payout_inr?: unknown } | undefined
  return typeof payout?.payout_inr === 'number' ? payout.payout_inr : null
}

/**
 * What the assistant did, in plain words, so the customer can see every step it took.
 * A refused call says what it tried, without the technical reason.
 */
export function describeToolCall(call: AgentToolCall): string {
  const args = call.arguments
  if (!call.ok) {
    return call.name === 'file_claim'
      ? 'Tried to file the claim; something still needs sorting out'
      : `Couldn't finish a check (${call.name.replaceAll('_', ' ')})`
  }
  switch (call.name) {
    case 'get_my_policy':
      return 'Looked up your policy'
    case 'list_garages':
      return `Found garages in ${String(call.result.city ?? 'your city').replace(/^\w/, (c) => c.toUpperCase())}`
    case 'get_required_documents':
      return `Checked the documents needed for ${claimTypeLabel(args.claim_type)}`
    case 'estimate_payout': {
      if (call.result.payout_pending === true)
        return call.result.cashless === true
          ? 'Checked your payout: our partner garage will quote it'
          : 'Checked your payout: confirmed once the repair estimate is in'
      const payout = payoutOf(call)
      return payout === null
        ? 'Estimated your payout'
        : `Estimated your payout: about ${formatInr(payout)}`
    }
    case 'file_claim':
      return `Filed claim ${String(call.result.claim_id)}`
    default:
      return `Used ${call.name.replaceAll('_', ' ')}`
  }
}
