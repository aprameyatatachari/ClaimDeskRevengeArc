import { describe, expect, it } from 'vitest'

import { EMPTY_DRAFT, stepProblems, stepsFor, toClaimPayload, type ClaimDraft } from './draft'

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
