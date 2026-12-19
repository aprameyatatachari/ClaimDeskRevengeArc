import { draftFromAnswers, readReopenedClaim, readScenePhotos, type ClaimAnswers } from './reopen'

const ANSWERS: ClaimAnswers = {
  claim_type: 'accident',
  incident_date: '2026-12-11',
  garage_id: 'G-01',
  description: 'Reversed into a pole.',
  declarations: {
    driver_had_valid_licence: true,
    alcohol_involved: false,
    commercial_use: false,
    cause: 'collision',
  },
  documents_submitted: ['RC', 'DRIVING_LICENCE'],
  estimate: [{ item: 'Rear bumper', part_type: 'plastic', amount_inr: 7000 }],
}

describe('draftFromAnswers', () => {
  it('reopens every answer the claim was sent with', () => {
    const draft = draftFromAnswers(ANSWERS)

    expect(draft).toMatchObject({
      claimType: 'accident',
      incidentDate: '2026-12-11',
      cause: 'collision',
      hadValidLicence: true,
      alcoholInvolved: false,
      commercialUse: false,
      garageId: 'G-01',
      documents: ['RC', 'DRIVING_LICENCE'],
    })
    expect(draft.estimate).toEqual([expect.objectContaining(ANSWERS.estimate[0])])
  })

  it('gives each estimate line its own row id for editing', () => {
    const [line] = draftFromAnswers(ANSWERS).estimate

    expect(line.rowId).toEqual(expect.any(String))
  })
})

describe('readReopenedClaim', () => {
  it('reads a reopened claim from router state', () => {
    const photo = new File(['x'], 'bumper.png', { type: 'image/png' })

    expect(readReopenedClaim({ reopened: { takenBackFrom: 'CL-0117', photos: [photo] } })).toEqual({
      takenBackFrom: 'CL-0117',
      photos: [photo],
    })
  })

  it.each([null, undefined, 'text', {}, { reopened: { photos: [] } }])(
    'ignores state that is not a reopened claim: %o',
    (state) => {
      expect(readReopenedClaim(state)).toBeNull()
    },
  )
})

describe('readScenePhotos', () => {
  it('keeps only the photos, and tells "none taken" from "not from the roadside"', () => {
    const photo = new File(['x'], 'scene.jpg', { type: 'image/jpeg' })

    expect(readScenePhotos({ scenePhotos: [photo, 'junk'] })).toEqual([photo])
    expect(readScenePhotos({ scenePhotos: [] })).toEqual([])
    expect(readScenePhotos(null)).toBeNull()
    expect(readScenePhotos({ scenePhotos: 'junk' })).toBeNull()
  })
})
