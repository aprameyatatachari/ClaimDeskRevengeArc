import { makePolicyHealth } from '@/test/factories'

import { coverUsedPercent, isRenewalSoon, renewalSummary, zeroDepSummary } from './health'

describe('coverUsedPercent', () => {
  it('is the share of the IDV already paid out', () => {
    expect(coverUsedPercent(makePolicyHealth({ idv_inr: 400_000, idv_used_inr: 100_000 }))).toBe(25)
  })

  it('never passes 100', () => {
    expect(coverUsedPercent(makePolicyHealth({ idv_inr: 1000, idv_used_inr: 5000 }))).toBe(100)
  })

  it('is 0 when there is no cover to measure', () => {
    expect(coverUsedPercent(makePolicyHealth({ idv_inr: 0, idv_used_inr: 0 }))).toBe(0)
  })
})

describe('zeroDepSummary', () => {
  it('says when the add-on is not part of the policy', () => {
    expect(zeroDepSummary(makePolicyHealth({ zero_dep_addon: false }))).toBe('Not included')
  })

  it('counts the claims left', () => {
    expect(zeroDepSummary(makePolicyHealth({ zero_dep_claims_left: 1 }))).toBe('1 of 2 claims left')
  })

  it('says when they are used up', () => {
    expect(zeroDepSummary(makePolicyHealth({ zero_dep_claims_left: 0 }))).toBe('Used up this year')
  })
})

describe('renewalSummary', () => {
  it.each([
    [200, 'in 200 days'],
    [1, 'in 1 day'],
    [0, 'Renews today'],
  ])('describes %i days to renewal as "%s"', (days, text) => {
    expect(renewalSummary(makePolicyHealth({ days_to_renewal: days }))).toBe(text)
  })

  it('says when the policy is not in force', () => {
    expect(renewalSummary(makePolicyHealth({ is_active: false }))).toBe('Not in force today')
  })
})

describe('isRenewalSoon', () => {
  it('is true within 30 days of renewal', () => {
    expect(isRenewalSoon(makePolicyHealth({ days_to_renewal: 30 }))).toBe(true)
    expect(isRenewalSoon(makePolicyHealth({ days_to_renewal: 31 }))).toBe(false)
  })
})
