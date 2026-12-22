import type { OpsClaim } from '@/features/claim/types'
import type { QueueResponse, QueueRow } from '@/features/queue/types'

export function makeRow(overrides: Partial<QueueRow> = {}): QueueRow {
  return {
    claim_id: 'CL-0115',
    policy_no: 'MP-1003',
    claim_type: 'accident',
    incident_date: '2026-12-08',
    reported_at: '2026-12-09T10:00:00',
    description: '',
    estimated_payable_inr: 21600,
    payout_pending: false,
    approved_amount_inr: null,
    ncb_at_stake_inr: 3150,
    status_updated_at: '2026-12-10T09:00:00',
    status: 'MANUAL_REVIEW',
    flags: ['LATE_INTIMATION'],
    missing_documents: [],
    holder_first_name: 'Rahul',
    city: 'Pune',
    make_model: 'Tata Nexon',
    reg_no: 'MH-14-AB-1234',
    garage: { garage_id: 'G-03', name: 'Baner Auto Works', city: 'Pune', network: true },
    next_action_owner: 'ops',
    escalation_tag: null,
    escalation_label: null,
    matched_rule: 'R5',
    reason: 'R5: Late intimation: manual review.',
    sla: { state: 'breached', hours_in_status: 107, deadline: '2026-12-12T09:00:00' },
    ...overrides,
  }
}

export function makeQueue(rows: QueueRow[]): QueueResponse {
  return {
    claims: rows,
    counts: {
      needs_action: rows.length,
      sla_risk: 1,
      docs_pending: 0,
      garage_quote: 0,
      senior_review: 0,
      decision_needed: 0,
      closed: 0,
      all: rows.length,
    },
    total: rows.length,
    generated_at: '2026-12-14T12:00:00',
  }
}

export function makeOpsClaim(overrides: Partial<OpsClaim> = {}): OpsClaim {
  const row = makeRow()
  return {
    ...row,
    policy: {
      policy_no: 'MP-1003',
      holder_first_name: 'Rahul',
      city: 'Pune',
      vehicle: {
        make_model: 'Tata Nexon',
        reg_no: 'MH-14-AB-1234',
        first_registration_date: '2021-01-01',
      },
      idv_inr: 420000,
      start_date: '2026-03-15',
      end_date: '2027-03-14',
      zero_dep_addon: false,
      ncb_percent: 25,
      base_od_premium_inr: 12600,
    },
    declarations: {
      driver_had_valid_licence: true,
      alcohol_involved: false,
      commercial_use: false,
      cause: 'collision',
    },
    documents: { required: ['RC'], submitted: ['RC'], missing: [] },
    estimate: [],
    decision: {
      status: 'MANUAL_REVIEW',
      flags: ['LATE_INTIMATION'],
      estimated_payable_inr: 21600,
      missing_documents: [],
      notifications: [],
      matched_rule: 'R5',
      reason: row.reason ?? '',
      ncb_at_stake_inr: 3150,
      payout: {
        method: 'lines',
        car_age_months: 68,
        zero_dep_applied: false,
        approved_claims_this_year: 0,
        lines: [],
        gross_estimate_inr: 22600,
        after_depreciation_inr: 22600,
        deductible_inr: 1000,
        idv_inr: 420000,
        capped_at_idv: false,
        payout_inr: 21600,
      },
      rule_trace: [],
    },
    photos: [],
    history: [],
    notifications: [],
    reminders_sent: 0,
    last_reminder_at: null,
    ncb_choice: null,
    source: 'customer',
    idv_used_this_year_inr: 0,
    allowed_transitions: ['SENIOR_REVIEW', 'DOCS_PENDING', 'APPROVED', 'REJECTED'],
    can_decide: true,
    rating: null,
    customer_view: {
      status: 'under_review',
      status_label: 'Under review',
      next_action: { title: 'We are checking', detail: '' },
    },
    ...overrides,
  }
}
