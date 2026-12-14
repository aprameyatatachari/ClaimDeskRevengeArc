import { pickScene, readLastScene, rememberScene, SCENE_IDS } from './posting-scene'

describe('pickScene', () => {
  it('can pick every scene when there was none before', () => {
    const picked = new Set([0, 0.26, 0.51, 0.76].map((value) => pickScene(null, () => value)))
    expect([...picked].sort()).toEqual([...SCENE_IDS].sort())
  })

  it('never shows the same scene twice in a row', () => {
    for (const previous of SCENE_IDS) {
      for (const value of [0, 0.3, 0.6, 0.9999]) {
        expect(pickScene(previous, () => value)).not.toBe(previous)
      }
    }
  })

  it('stays in range when random returns its upper edge', () => {
    expect(SCENE_IDS).toContain(pickScene(null, () => 1))
  })
})

describe('remembering the last scene', () => {
  beforeEach(() => window.sessionStorage.clear())

  it('reads back the scene it stored', () => {
    rememberScene('plane')
    expect(readLastScene()).toBe('plane')
  })

  it('ignores anything that is not a scene', () => {
    window.sessionStorage.setItem('claimdesk.lastPostingScene', 'rocket')
    expect(readLastScene()).toBeNull()
  })
})
