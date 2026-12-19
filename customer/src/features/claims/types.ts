import type {
  ClaimType,
  Documents,
  EstimateLine,
  Garage,
  NextAction,
  Payout,
  Photo,
} from '@claimdesk/shared/api-types'

/** The customer's view of a status: never reveals internal review states. */
export type { CustomerStatusKey } from '@claimdesk/shared/status-tone'
import type { CustomerStatusKey } from '@claimdesk/shared/status-tone'

export type ClaimSummary = {
  claim_id: string
  policy_no: string
  claim_type: ClaimType
  incident_date: string
  reported_at: string
  description: string
  estimated_payable_inr: number | null
  /** No estimate lines yet, so the payout isn't known (it is not ₹0). */
  payout_pending: boolean
  approved_amount_inr: number | null
  ncb_at_stake_inr: number
  status_updated_at: string
  status: CustomerStatusKey
  status_label: string
  garage: Garage | null
  next_action: NextAction
}

export type TimelineEntry = { at: string; event_type: string; message: string }
export type InboxMessage = { at: string; template: string; message: string }

/** When a claim in review is likely to be decided. */
export type DecisionEta = {
  expected_at: string
  latest_at: string
  /** From how long past reviews took, or our 48-hour promise when there are too few. */
  basis: 'history' | 'promise'
  sample_size: number
  is_overdue: boolean
}

/** How the customer rated the way a finished claim was handled. */
export type Rating = { score: number; comment: string; rated_at: string }

export type ClaimDetail = ClaimSummary & {
  documents: Documents
  estimate: EstimateLine[]
  payout: Payout | null
  photos: Photo[]
  timeline: TimelineEntry[]
  messages: InboxMessage[]
  can_upload: boolean
  can_withdraw: boolean
  needs_ncb_decision: boolean
  /** True once the claim is settled or declined; the rating given can still be changed. */
  can_rate: boolean
  rating: Rating | null
  /** Set only while someone is reviewing the claim. */
  decision_eta: DecisionEta | null
  /** Until when the customer may take the claim back to edit it; null once they can't. */
  take_back_until: string | null
}
