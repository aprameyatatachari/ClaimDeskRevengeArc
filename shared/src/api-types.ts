/** Shapes returned by the ClaimDesk API. Field names match the backend exactly. */

export type ClaimType = 'accident' | 'theft' | 'flood' | 'glass'

export type ClaimStatus =
  | 'DOCS_PENDING'
  | 'AWAITING_GARAGE_QUOTE'
  | 'MANUAL_REVIEW'
  | 'SENIOR_REVIEW'
  | 'CUSTOMER_CONFIRMATION_PENDING'
  | 'REJECT_RECOMMENDED'
  | 'FAST_TRACK_APPROVED'
  | 'APPROVED'
  | 'SETTLED'
  | 'REJECTED'
  | 'AUTO_CLOSED'
  | 'WITHDRAWN'

export type Garage = { garage_id: string; name: string; city: string; network: boolean }

export type Policy = {
  policy_no: string
  holder_first_name: string
  city: string
  vehicle: { make_model: string; reg_no: string; first_registration_date: string }
  idv_inr: number
  start_date: string
  end_date: string
  zero_dep_addon: boolean
  ncb_percent: number
  base_od_premium_inr: number
}

export type PayoutLine = {
  item: string
  part_type: string
  amount_inr: number
  depreciation_percent: number
  after_depreciation_inr: number
}

export type Payout = {
  method: 'theft' | 'lines'
  car_age_months: number
  zero_dep_applied: boolean
  approved_claims_this_year: number
  lines: PayoutLine[]
  gross_estimate_inr: number
  after_depreciation_inr: number
  deductible_inr: number
  idv_inr: number
  capped_at_idv: boolean
  payout_inr: number
}

export type NextAction = {
  owner: 'customer' | 'ops' | 'garage' | 'none'
  title: string
  detail: string
  due_at: string | null
}

export type EstimateLine = { item: string; part_type: string; amount_inr: number }

export type Photo = {
  photo_id: number
  filename: string
  media_type: string
  size_bytes: number
  uploaded_at: string
  url: string
}

export type Documents = { required: string[]; submitted: string[]; missing: string[] }

export type RuleCheck = { rule: string; matched: boolean; reason: string }

export type Decision = {
  status: ClaimStatus
  flags: string[]
  estimated_payable_inr: number
  missing_documents: string[]
  notifications: string[]
  matched_rule: string
  reason: string
  ncb_at_stake_inr: number
  payout: Payout
  rule_trace: RuleCheck[]
  origin?: 'seed'
}
