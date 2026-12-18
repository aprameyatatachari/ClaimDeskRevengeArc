import type { PolicyHealth } from './api'

const PERCENT = 100
const RENEWAL_SOON_DAYS = 30

/** Share of this year's cover already paid out, 0 to 100. */
export function coverUsedPercent(health: PolicyHealth): number {
  if (health.idv_inr <= 0) return 0
  return Math.min(PERCENT, Math.round((health.idv_used_inr / health.idv_inr) * PERCENT))
}

/** How the zero-dep add-on stands, in words. */
export function zeroDepSummary(health: PolicyHealth): string {
  if (!health.zero_dep_addon) return 'Not included'
  const left = health.zero_dep_claims_left
  if (left === 0) return 'Used up this year'
  return `${left} of ${health.zero_dep_claim_limit} claims left`
}

/** When the policy renews, in words. */
export function renewalSummary(health: PolicyHealth): string {
  if (!health.is_active) return 'Not in force today'
  const days = health.days_to_renewal
  if (days === 0) return 'Renews today'
  return `in ${days} day${days === 1 ? '' : 's'}`
}

/** True when renewal is close enough to mention up front. */
export function isRenewalSoon(health: PolicyHealth): boolean {
  return health.is_active && health.days_to_renewal <= RENEWAL_SOON_DAYS
}
