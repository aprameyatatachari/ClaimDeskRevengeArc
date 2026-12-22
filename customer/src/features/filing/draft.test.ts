import { describe, expect, it } from 'vitest'

import {
  addScannedLines,
  customerDocuments,
  EMPTY_DRAFT,
  isCashless,
  stepProblems,
  stepsFor,
  toClaimPayload,
  type ClaimDraft,
} from './draft'

const TODAY = '2026-12-14'

function makeDraft(overrides: Partial<ClaimDraft> = {}): ClaimDraft {
  return {
    ...EMPTY_DRAFT,
    claimType: 'accident',
    incidentDate: '2026-12-12',
    cause: 'collision',
    hadValidLicence: true,
    alcoholInvolved: false,
    commercialUse: false,
    garageId: 'G-01',
    ...overrides,
  }
}

describe('stepProblems', () => {
  it('lets a complete first step through', () => {
    expect(stepProblems('what', makeDraft(), TODAY)).toEqual([])
  })

  it('asks for every missing answer on the first step', () => {
    expect(stepProblems('what', EMPTY_DRAFT, TODAY)).toHaveLength(4)
  })

  it('rejects an incident date in the future', () => {
    expect(stepProblems('what', makeDraft({ incidentDate: '2026-12-15' }), TODAY)).toEqual([
      "The date can't be in the future.",
    ])
  })

  it('needs a garage on the garage step', () => {
    expect(stepProblems('garage', makeDraft({ garageId: null }), TODAY)).toEqual([
      'Choose the garage repairing your car.',
    ])
  })

  it('has no garage step for a stolen car', () => {
    expect(stepsFor('theft')).toEqual(['what', 'estimate', 'documents', 'review'])
  })

  it('keeps the garage step for repairs, and before a type is chosen', () => {
    expect(stepsFor('accident')).toContain('garage')
    expect(stepsFor(null)).toContain('garage')
  })

  it('never sends a garage with a theft claim', () => {
    const payload = toClaimPayload(makeDraft({ claimType: 'theft', garageId: 'G-01' }))
    expect(payload.garage_id).toBeNull()
  })

  it('allows an empty estimate but not a half-filled line', () => {
    expect(stepProblems('estimate', makeDraft({ estimate: [] }), TODAY)).toEqual([])
    const halfFilled = makeDraft({
      estimate: [{ item: 'Bumper', part_type: 'plastic', amount_inr: 0 }],
    })
    expect(stepProblems('estimate', halfFilled, TODAY)).toHaveLength(1)
  })
})

describe('toClaimPayload', () => {
  it('shapes the draft like the API expects', () => {
    const payload = toClaimPayload(
      makeDraft({
        description: '  Rear-ended  ',
        documents: ['RC', 'PHOTOS'],
        estimate: [{ item: ' Bumper ', part_type: 'plastic', amount_inr: 9000 }],
      }),
    )
    expect(payload).toEqual({
      claim_type: 'accident',
      incident_date: '2026-12-12',
      garage_id: 'G-01',
      description: 'Rear-ended',
      declarations: {
        driver_had_valid_licence: true,
        alcohol_involved: false,
        commercial_use: false,
        cause: 'collision',
      },
      documents_submitted: ['RC'],
      estimate: [{ item: 'Bumper', part_type: 'plastic', amount_inr: 9000 }],
    })
  })

  it('sends no estimate and no estimate document for a cashless repair', () => {
    const payload = toClaimPayload(
      makeDraft({
        documents: ['RC', 'REPAIR_ESTIMATE'],
        estimate: [{ item: 'Bumper', part_type: 'plastic', amount_inr: 9000 }],
      }),
      { cashless: true },
    )
    expect(payload.estimate).toEqual([])
    expect(payload.documents_submitted).toEqual(['RC'])
  })

  it('drops estimate lines on theft claims', () => {
    const payload = toClaimPayload(
      makeDraft({
        claimType: 'theft',
        estimate: [{ item: 'x', part_type: 'metal', amount_inr: 1 }],
      }),
    )
    expect(payload.estimate).toEqual([])
  })
})

describe('cashless repairs', () => {
  const partner = { garage_id: 'G-01', name: 'Silk Board Motors', city: 'Bengaluru', network: true }
  const outside = { ...partner, garage_id: 'G-02', network: false }

  it('are repairs at the chosen partner garage', () => {
    expect(isCashless(makeDraft({ garageId: 'G-01' }), partner)).toBe(true)
    expect(isCashless(makeDraft({ garageId: 'G-02' }), outside)).toBe(false)
    expect(isCashless(makeDraft({ claimType: 'theft', garageId: 'G-01' }), partner)).toBe(false)
    expect(isCashless(makeDraft({ garageId: 'G-01' }), undefined)).toBe(false)
  })

  it('skip the estimate step', () => {
    expect(stepsFor('accident', { cashless: true })).toEqual([
      'what',
      'garage',
      'documents',
      'review',
    ])
  })

  it('do not ask the customer for the repair estimate', () => {
    const required = ['RC', 'REPAIR_ESTIMATE', 'PHOTOS']
    expect(customerDocuments(required, { cashless: true })).toEqual(['RC', 'PHOTOS'])
    expect(customerDocuments(required)).toEqual(required)
  })
})

describe('addScannedLines', () => {
  const door = { item: 'Rear door', part_type: 'metal', amount_inr: 12_000 }
  const tyre = { item: 'Tyre', part_type: 'rubber', amount_inr: 4500 }

  it('keeps typed lines, drops unpriced ones and adds the scanned ones', () => {
    const typed = { ...door, rowId: 'typed' }
    const unpriced = { item: 'Repair', part_type: 'metal', amount_inr: 0 }

    const lines = addScannedLines([typed, unpriced], [tyre])

    expect(lines).toEqual([typed, { ...tyre, rowId: expect.any(String) as string }])
  })

  it('does not double the estimate when the same quote is scanned again', () => {
    const once = addScannedLines([], [door, tyre])

    expect(addScannedLines(once, [door, tyre])).toEqual(once)
  })

  it('keeps two equal lines from one quote', () => {
    expect(addScannedLines([], [tyre, tyre])).toHaveLength(2)
  })

  it('stops at the number of lines the server accepts', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ ...tyre, item: `Tyre ${i}` }))

    expect(addScannedLines([], many)).toHaveLength(50)
  })
})
