import type { EstimatePreview } from '@/features/filing/api'
import { makePayout } from '@/test/factories'

import { judgeClaim } from './verdict'

function makePreview(payoutInr: number, overrides: Partial<EstimatePreview> = {}): EstimatePreview {
  return {
    payout: makePayout({ payout_inr: payoutInr }),
    payout_pending: false,
    ncb_at_stake_inr: 4000,
    ncb_advisory: false,
    policy_active: true,
    ...overrides,
  }
}

describe('judgeClaim', () => {
  it('says claim when it pays more than the bonus lost', () => {
    expect(judgeClaim(makePreview(10_000))).toEqual({
      kind: 'claim',
      payoutInr: 10_000,
      bonusLostInr: 4000,
      differenceInr: 6000,
    })
  })

  it('says skip when the bonus is worth more', () => {
    expect(judgeClaim(makePreview(3300))).toMatchObject({ kind: 'skip', differenceInr: 700 })
  })

  it('says skip when both are equal, since a claim would gain nothing', () => {
    expect(judgeClaim(makePreview(4000))).toMatchObject({ kind: 'skip', differenceInr: 0 })
  })

  it('says claim when there is no bonus to lose', () => {
    expect(judgeClaim(makePreview(500, { ncb_at_stake_inr: 0 }))).toMatchObject({ kind: 'claim' })
  })

  it('says nothing is paid when the payout is zero', () => {
    expect(judgeClaim(makePreview(0))).toEqual({ kind: 'nothing-paid' })
  })

  it('waits for a repair cost before judging', () => {
    expect(judgeClaim(makePreview(0, { payout_pending: true }))).toEqual({ kind: 'unknown' })
  })

  it('says not covered when the policy was not in force', () => {
    expect(judgeClaim(makePreview(10_000, { policy_active: false }))).toEqual({
      kind: 'not-covered',
    })
  })
})
