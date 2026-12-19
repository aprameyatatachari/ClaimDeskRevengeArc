/** GET /api/ops/analytics. Rates are 0–1; money is whole rupees. */
export type Analytics = {
  generated_at: string
  load: {
    total_claims: number
    open_claims: number
    filed_today: number
    filed_last_7_days: number
    by_status: Record<string, number>
    by_type: Record<string, number>
  }
  automation: {
    triaged_claims: number
    straight_through_rate: number
    fast_track_rate: number
    fast_track_count: number
    average_fast_track_payout_inr: number
  }
  sla: {
    in_review: number
    breached_now: number
    breached_claim_ids: string[]
    breach_alerts_sent: number
    aging: Record<'under_24h' | '24_to_48h' | '48h_to_7d' | 'over_7d', number>
  }
  cycle_time: { decided_claims: number; average_days: number | null; median_days: number | null }
  money: {
    open_estimated_exposure_inr: number
    approved_total_inr: number
    settled_total_inr: number
    estimated_for_approved_inr: number
  }
  rules: Record<string, number>
  flags: Record<string, number>
  garages: {
    by_garage: { garage_id: string; name: string; city: string; network: boolean; claims: number }[]
    network_share: number
  }
  intake: { date: string; claims: number }[]
  ncb_advisory: { advised: number; proceeded: number; withdrawn: number; waiting: number }
  satisfaction: {
    rated_claims: number
    rateable_claims: number
    /** 1 to 5, or null before the first rating. */
    average_score: number | null
    by_score: Record<string, number>
    latest_low: { claim_id: string; score: number; comment: string; rated_at: string }[]
  }
  document_chase: { docs_pending: number; reminders_sent: number; auto_closed: number }
}
