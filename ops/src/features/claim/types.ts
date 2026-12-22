import type { CustomerStatusKey } from '@claimdesk/shared/status-tone'
import type { Decision, Documents, EstimateLine, Photo, Policy } from '@claimdesk/shared/api-types'

import type { QueueRow } from '@/features/queue/types'

export type HistoryEvent = {
  event_id: number
  at: string
  actor: string
  event_type: string
  from_status: string | null
  to_status: string | null
  public_message: string | null
  internal_note: string | null
}

export type OutboxMessage = {
  at: string
  recipient: 'customer' | 'ops_lead'
  template: string
  message: string
  claim_id?: string
  notification_id?: number
}

/** A photo with what the camera recorded, compared with the incident date. */
export type OpsPhoto = Photo & {
  taken_at: string | null
  date_check: 'ok' | 'before_incident' | 'after_upload' | 'unknown'
}

/** The customer's rating of a finished claim, 1 (very poor) to 5 (very good). */
export type Rating = { score: number; comment: string; rated_at: string }

export type OpsClaim = QueueRow & {
  policy: Policy
  declarations: {
    driver_had_valid_licence: boolean
    alcohol_involved: boolean
    commercial_use: boolean
    cause: string
  }
  documents: Documents
  estimate: EstimateLine[]
  decision: Decision
  photos: OpsPhoto[]
  history: HistoryEvent[]
  notifications: OutboxMessage[]
  reminders_sent: number
  last_reminder_at: string | null
  ncb_choice: string | null
  source: string
  idv_used_this_year_inr: number
  /** The moves the signed-in role may make. */
  allowed_transitions: string[]
  /** True for senior ops and admins: they approve, reject, settle and enter estimate lines. */
  can_decide: boolean
  rating: Rating | null
  customer_view: {
    status: CustomerStatusKey
    status_label: string
    next_action: { title: string; detail: string }
  }
}

export type OpsUpdate = {
  status?: string
  approved_amount_inr?: number
  requested_documents?: string[]
  public_message?: string
  internal_note?: string
  escalation_tag?: string
}
