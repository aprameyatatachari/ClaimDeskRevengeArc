import type { EstimatePreview } from '@/features/filing/api'

/**
 * Whether a claim leaves the customer better off, using the same figures as filing.
 * - `unknown`: no repair cost yet.
 * - `not-covered`: the date is outside the policy.
 * - `nothing-paid`: the deductible and depreciation use up the whole repair cost.
 * - `claim` / `skip`: the payout is more, or not more, than the no-claim bonus it costs.
 */
export type Verdict =
  | { kind: 'unknown' | 'not-covered' | 'nothing-paid' }
  | { kind: 'claim' | 'skip'; payoutInr: number; bonusLostInr: number; differenceInr: number }

export function judgeClaim(preview: EstimatePreview): Verdict {
  if (!preview.policy_active) return { kind: 'not-covered' }
  if (preview.payout_pending) return { kind: 'unknown' }
  const payoutInr = preview.payout.payout_inr
  if (payoutInr === 0) return { kind: 'nothing-paid' }
  const bonusLostInr = preview.ncb_at_stake_inr
  return {
    kind: payoutInr > bonusLostInr ? 'claim' : 'skip',
    payoutInr,
    bonusLostInr,
    differenceInr: Math.abs(payoutInr - bonusLostInr),
  }
}
