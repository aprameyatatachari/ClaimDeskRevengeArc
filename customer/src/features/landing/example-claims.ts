import type { Payout, PayoutLine } from '@claimdesk/shared/api-types'

/**
 * Worked examples for the landing page, priced by the same SureDrive rules (M-3 to M-9)
 * the real estimate uses. The car and the claims are made up; the sums are not.
 */

const DEDUCTIBLE_INR = 1_000

/** The example car: about two and a half years old, so metal parts lose 15%. */
export const EXAMPLE_CAR = {
  description: 'a hatchback about two and a half years old',
  ageMonths: 30,
  idvInr: 420_000,
  ncbPercent: 35,
  baseOdPremiumInr: 14_000,
} as const

/** What the example car's no-claim bonus is worth at renewal (M-9). */
export const EXAMPLE_NCB_AT_STAKE_INR = Math.round(
  (EXAMPLE_CAR.ncbPercent / 100) * EXAMPLE_CAR.baseOdPremiumInr,
)

type PartType = 'plastic' | 'rubber' | 'fibreglass' | 'glass' | 'paint' | 'labour' | 'metal'

const DEPRECIATION_PERCENT: Record<Exclude<PartType, 'metal'>, number> = {
  plastic: 50,
  rubber: 50,
  fibreglass: 30,
  glass: 0,
  paint: 25,
  labour: 0,
}

// Metal depreciation by full months of car age (M-4), as [up to and including, percent].
const METAL_BY_AGE: [number, number][] = [
  [6, 0],
  [12, 5],
  [24, 10],
  [36, 15],
  [48, 25],
  [60, 35],
]
const METAL_OLDEST_PERCENT = 40

export function metalDepreciationPercent(ageMonths: number): number {
  return METAL_BY_AGE.find(([upTo]) => ageMonths <= upTo)?.[1] ?? METAL_OLDEST_PERCENT
}

type ExampleLine = { item: string; partType: PartType; amountInr: number }

export type ExampleClaim = { id: string; label: string; lines: ExampleLine[] }

export const EXAMPLE_CLAIMS: ExampleClaim[] = [
  {
    id: 'scrape',
    label: 'Scraped bumper',
    lines: [
      { item: 'Rear bumper repair', partType: 'plastic', amountInr: 4_200 },
      { item: 'Paint', partType: 'paint', amountInr: 1_800 },
      { item: 'Labour', partType: 'labour', amountInr: 1_500 },
    ],
  },
  {
    id: 'front',
    label: 'Front-end hit',
    lines: [
      { item: 'Front bumper', partType: 'plastic', amountInr: 9_800 },
      { item: 'Bonnet', partType: 'metal', amountInr: 14_500 },
      { item: 'Paint', partType: 'paint', amountInr: 6_200 },
      { item: 'Labour', partType: 'labour', amountInr: 4_000 },
    ],
  },
  {
    id: 'windscreen',
    label: 'Cracked windscreen',
    lines: [
      { item: 'Windscreen', partType: 'glass', amountInr: 11_500 },
      { item: 'Fitting', partType: 'labour', amountInr: 1_200 },
    ],
  },
]

function priceLine(line: ExampleLine, zeroDep: boolean): PayoutLine {
  const rate =
    line.partType === 'metal'
      ? metalDepreciationPercent(EXAMPLE_CAR.ageMonths)
      : DEPRECIATION_PERCENT[line.partType]
  const percent = zeroDep ? 0 : rate
  return {
    item: line.item,
    part_type: line.partType,
    amount_inr: line.amountInr,
    depreciation_percent: percent,
    after_depreciation_inr: Math.round(line.amountInr * (1 - percent / 100)),
  }
}

/** The payout for an example claim on the example car, with or without the zero-dep add-on. */
export function priceExampleClaim(claim: ExampleClaim, zeroDep: boolean): Payout {
  const lines = claim.lines.map((line) => priceLine(line, zeroDep))
  const gross = lines.reduce((sum, line) => sum + line.amount_inr, 0)
  const afterDepreciation = lines.reduce((sum, line) => sum + line.after_depreciation_inr, 0)
  const uncapped = Math.max(afterDepreciation - DEDUCTIBLE_INR, 0)
  return {
    method: 'lines',
    car_age_months: EXAMPLE_CAR.ageMonths,
    zero_dep_applied: zeroDep,
    approved_claims_this_year: 0,
    lines,
    gross_estimate_inr: gross,
    after_depreciation_inr: afterDepreciation,
    deductible_inr: DEDUCTIBLE_INR,
    idv_inr: EXAMPLE_CAR.idvInr,
    capped_at_idv: uncapped > EXAMPLE_CAR.idvInr,
    payout_inr: Math.min(uncapped, EXAMPLE_CAR.idvInr),
  }
}
