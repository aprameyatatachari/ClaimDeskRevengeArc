import { EMPTY_DRAFT } from '@/features/filing/draft'

import { addSceneToDraft, sceneNote, type Scene } from './scene'

const SCENE: Scene = {
  recordedAt: '2026-12-19T22:13:05',
  place: { latitude: 12.971599, longitude: 77.594566, accuracyM: 18.4 },
}

describe('sceneNote', () => {
  it('records the time and place', () => {
    expect(sceneNote(SCENE)).toMatch(
      /^Recorded at the scene: 19 Dec.*, at 12\.97160, 77\.59457 \(within 18 m\)\.$/,
    )
  })

  it('records the time alone when there is no location', () => {
    expect(sceneNote({ ...SCENE, place: null })).not.toContain('within')
  })
})

describe('addSceneToDraft', () => {
  it('fills an empty draft with what the roadside knows', () => {
    expect(addSceneToDraft(EMPTY_DRAFT, SCENE, 'G-01')).toMatchObject({
      claimType: 'accident',
      cause: 'collision',
      incidentDate: '2026-12-19',
      garageId: 'G-01',
      description: sceneNote(SCENE),
    })
  })

  it('keeps every answer the customer already gave', () => {
    const begun = {
      ...EMPTY_DRAFT,
      claimType: 'glass' as const,
      cause: 'falling_object',
      incidentDate: '2026-12-18',
      garageId: 'G-02',
      description: 'A branch fell on it.',
    }

    expect(addSceneToDraft(begun, SCENE, null)).toEqual({
      ...begun,
      description: `A branch fell on it.\n${sceneNote(SCENE)}`,
    })
  })

  it('replaces the earlier note when recorded again', () => {
    const once = addSceneToDraft(EMPTY_DRAFT, { ...SCENE, place: null }, null)

    expect(addSceneToDraft(once, SCENE, null).description).toBe(sceneNote(SCENE))
  })
})
