import type { Payout, Policy } from '@claimdesk/shared/api-types'

import type { ClaimDetail } from '@/features/claims/types'
import type { PolicyHealth } from '@/features/policy/api'
import type { Session } from '@/features/session/api'

export function makePolicy(overrides: Partial<Policy> = {}): Policy {
  return {
    policy_no: 'MP-1006',
    holder_first_name: 'Neha',
    city: 'Bengaluru',
    vehicle: {
      make_model: 'Maruti Baleno',
      reg_no: 'KA-03-LM-4321',
      first_registration_date: '2022-03-10',
    },
    idv_inr: 560000,
    start_date: '2026-04-01',
    end_date: '2027-03-31',
    zero_dep_addon: false,
    ncb_percent: 35,
    base_od_premium_inr: 22000,
    ...overrides,
  }
}

export function makePayout(overrides: Partial<Payout> = {}): Payout {
  return {
    method: 'lines',
    car_age_months: 57,
    zero_dep_applied: false,
    approved_claims_this_year: 0,
    lines: [
      {
        item: 'Rear bumper',
        part_type: 'plastic',
        amount_inr: 9000,
        depreciation_percent: 50,
        after_depreciation_inr: 4500,
      },
      {
        item: 'Labour',
        part_type: 'labour',
        amount_inr: 3250,
        depreciation_percent: 0,
        after_depreciation_inr: 3250,
      },
    ],
    gross_estimate_inr: 12250,
    after_depreciation_inr: 7750,
    deductible_inr: 1000,
    idv_inr: 560000,
    capped_at_idv: false,
    payout_inr: 6750,
    ...overrides,
  }
}

export function makeClaim(overrides: Partial<ClaimDetail> = {}): ClaimDetail {
  return {
    claim_id: 'CL-0201',
    policy_no: 'MP-1006',
    claim_type: 'accident',
    incident_date: '2026-12-12',
    reported_at: '2026-12-13T10:00:00',
    description: '',
    estimated_payable_inr: 6750,
    payout_pending: false,
    approved_amount_inr: null,
    ncb_at_stake_inr: 7700,
    status_updated_at: '2026-12-13T10:00:00',
    status: 'decision_needed',
    status_label: 'Your decision needed',
    garage: { garage_id: 'G-01', name: 'Speedy Motors', city: 'Bengaluru', network: true },
    next_action: {
      owner: 'customer',
      title: 'Choose: claim or keep your bonus',
      detail: '',
      due_at: null,
    },
    documents: { required: ['RC'], submitted: ['RC'], missing: [] },
    estimate: [],
    payout: makePayout(),
    photos: [],
    timeline: [],
    messages: [],
    can_upload: true,
    can_withdraw: true,
    needs_ncb_decision: true,
    can_rate: false,
    rating: null,
    decision_eta: null,
    take_back_until: null,
    ...overrides,
  }
}

export function makeSession(overrides: Partial<Session> = {}): Session {
  const policy = makePolicy()
  return {
    account: {
      user_id: 'U-CUST-NEHA',
      email: 'neha@demo.claimdesk.test',
      full_name: 'Neha Kulkarni',
    },
    policy,
    policies: [
      {
        policy_no: policy.policy_no,
        make_model: policy.vehicle.make_model,
        reg_no: policy.vehicle.reg_no,
      },
    ],
    ncb_at_stake_inr: 7700,
    ...overrides,
  }
}

export function makePolicyHealth(overrides: Partial<PolicyHealth> = {}): PolicyHealth {
  return {
    idv_inr: 560000,
    idv_used_inr: 0,
    idv_left_inr: 560000,
    approved_claims_this_year: 0,
    ncb_percent: 35,
    ncb_value_inr: 4200,
    zero_dep_addon: true,
    zero_dep_claims_left: 2,
    zero_dep_claim_limit: 2,
    start_date: '2026-04-01',
    end_date: '2027-03-31',
    days_to_renewal: 109,
    is_active: true,
    ...overrides,
  }
}
