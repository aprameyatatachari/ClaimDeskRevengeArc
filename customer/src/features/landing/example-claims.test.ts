import {
  EXAMPLE_CLAIMS,
  EXAMPLE_NCB_AT_STAKE_INR,
  metalDepreciationPercent,
  priceExampleClaim,
} from './example-claims'

const claim = (id: string) => {
  const found = EXAMPLE_CLAIMS.find((example) => example.id === id)
  if (!found) throw new Error(`no example ${id}`)
  return found
}

describe('priceExampleClaim', () => {
  it('prices a front-end hit with part depreciation and the ₹1,000 deductible', () => {
    const payout = priceExampleClaim(claim('front'), false)

    // 9,800 × 50% + 14,500 × 85% + 6,200 × 75% + 4,000 = 25,875, less 1,000.
    expect(payout.after_depreciation_inr).toBe(25_875)
    expect(payout.payout_inr).toBe(24_875)
  })

  it('pays full part prices with the zero-dep add-on', () => {
    const payout = priceExampleClaim(claim('front'), true)

    expect(payout.lines.every((line) => line.depreciation_percent === 0)).toBe(true)
    expect(payout.payout_inr).toBe(33_500)
  })

  it('never depreciates glass or labour', () => {
    expect(priceExampleClaim(claim('windscreen'), false).payout_inr).toBe(11_700)
  })

  it('makes the scraped bumper cost more in lost bonus than it pays', () => {
    const payout = priceExampleClaim(claim('scrape'), false)

    expect(payout.payout_inr).toBe(3_950)
    expect(EXAMPLE_NCB_AT_STAKE_INR).toBe(4_900)
    expect(EXAMPLE_NCB_AT_STAKE_INR).toBeGreaterThan(payout.payout_inr)
  })
})

describe('metalDepreciationPercent', () => {
  it.each([
    [6, 0],
    [7, 5],
    [12, 5],
    [24, 10],
    [36, 15],
    [48, 25],
    [60, 35],
    [61, 40],
  ])('is right for a car %i months old', (ageMonths, percent) => {
    expect(metalDepreciationPercent(ageMonths)).toBe(percent)
  })
})
