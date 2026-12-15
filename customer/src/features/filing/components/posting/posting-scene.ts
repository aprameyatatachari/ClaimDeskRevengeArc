import type { ClaimSummary } from '@/features/claims/types'

/** The ways a filed claim can travel to the claims team. One is picked at random each time. */
export const SCENE_IDS = ['letterbox', 'plane', 'tube', 'stamp'] as const
export type SceneId = (typeof SCENE_IDS)[number]

/** What every scene shows of the claim it is sending. */
export type PostedClaim = Pick<ClaimSummary, 'claim_id' | 'claim_type' | 'estimated_payable_inr'> &
  Partial<Pick<ClaimSummary, 'payout_pending'>>

/** Props every scene takes. A scene calls `onLanded` once the claim has arrived. */
export type SceneProps = { claim: PostedClaim; onLanded: () => void }

const LAST_SCENE_KEY = 'claimdesk.lastPostingScene'

export function isSceneId(value: unknown): value is SceneId {
  return SCENE_IDS.some((id) => id === value)
}

/**
 * Picks a scene at random, never the same one twice in a row, so filing again still surprises.
 *
 * @param previous - the scene shown last time, if any
 * @param random - a number in [0, 1), normally `Math.random`
 */
export function pickScene(previous: SceneId | null, random: () => number): SceneId {
  const choices = SCENE_IDS.filter((id) => id !== previous)
  const index = Math.min(Math.floor(random() * choices.length), choices.length - 1)
  return choices[index]
}

/** The scene shown last in this browser tab, or null when there is none or storage is blocked. */
export function readLastScene(): SceneId | null {
  try {
    const stored = window.sessionStorage.getItem(LAST_SCENE_KEY)
    return isSceneId(stored) ? stored : null
  } catch {
    // Storage can be disabled (private mode, strict settings); then any scene may repeat.
    return null
  }
}

export function rememberScene(scene: SceneId): void {
  try {
    window.sessionStorage.setItem(LAST_SCENE_KEY, scene)
  } catch {
    // See readLastScene: without storage, the next pick just doesn't avoid this scene.
  }
}
