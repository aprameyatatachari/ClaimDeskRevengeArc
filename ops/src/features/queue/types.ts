import type { ClaimStatus, ClaimType, Garage } from '@claimdesk/shared/api-types'

export const VIEWS = [
  'needs_action',
  'sla_risk',
  'docs_pending',
  'garage_quote',
  'senior_review',
  'decision_needed',
  'closed',
  'all',
] as const
export type QueueView = (typeof VIEWS)[number]

export const VIEW_LABELS: Record<QueueView, string> = {
  needs_action: 'Needs action',
  sla_risk: 'SLA risk',
  docs_pending: 'Docs pending',
  garage_quote: 'Garage quote',
  senior_review: 'Senior review',
  decision_needed: 'Customer deciding',
  closed: 'Closed',
  all: 'All claims',
}

export type SortKey =
  'reported_at' | 'status_updated_at' | 'estimated_payable_inr' | 'incident_date'
export type SlaState = 'ok' | 'due_soon' | 'breached' | 'none'

export type QueueRow = {
  claim_id: string
  policy_no: string
  claim_type: ClaimType
  incident_date: string
  reported_at: string
  description: string
  estimated_payable_inr: number
  /** True while there are no estimate lines yet, so the payout is not known. */
  payout_pending: boolean
  approved_amount_inr: number | null
  ncb_at_stake_inr: number
  status_updated_at: string
  status: ClaimStatus
  flags: string[]
  missing_documents: string[]
  holder_first_name: string
  city: string
  make_model: string
  reg_no: string
  garage: Garage | null
  next_action_owner: 'customer' | 'ops' | 'garage' | 'none'
  /** Set while the claim waits in SENIOR_REVIEW: what ops asked the senior to look at. */
  escalation_tag: string | null
  escalation_label: string | null
  matched_rule: string | null
  reason: string | null
  sla: { state: SlaState; hours_in_status: number; deadline: string | null }
}

export type QueueResponse = {
  claims: QueueRow[]
  counts: Record<QueueView, number>
  total: number
  generated_at: string
}

export type QueueQuery = {
  view: QueueView
  q: string
  status: string
  claimType: string
  flag: string
  network: '' | 'true' | 'false'
  sort: SortKey
  order: 'asc' | 'desc'
}

export const DEFAULT_QUERY: QueueQuery = {
  view: 'needs_action',
  q: '',
  status: '',
  claimType: '',
  flag: '',
  network: '',
  sort: 'status_updated_at',
  order: 'asc',
}
