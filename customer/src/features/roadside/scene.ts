import { formatDateTime } from '@claimdesk/shared/format'

import type { ClaimDraft } from '@/features/filing/draft'

import type { Place } from './nearest-city'

/** The time and, if the phone shared it, the place recorded at the roadside. */
export type Scene = { recordedAt: string; place: (Place & { accuracyM: number }) | null }

const NOTE_START = 'Recorded at the scene: '
const COORDINATE_DECIMALS = 5

/** One line for the claim's description, so a reviewer sees where and when it happened. */
export function sceneNote({ recordedAt, place }: Scene): string {
  const time = `${NOTE_START}${formatDateTime(recordedAt)}`
  if (!place) return `${time}.`
  const coordinates = [place.latitude, place.longitude]
    .map((degrees) => degrees.toFixed(COORDINATE_DECIMALS))
    .join(', ')
  return `${time}, at ${coordinates} (within ${Math.round(place.accuracyM)} m).`
}

/**
 * Add what was recorded at the roadside to a draft. Answers the customer already gave are kept;
 * recording again replaces the earlier note instead of adding a second one.
 */
export function addSceneToDraft(
  draft: ClaimDraft,
  scene: Scene,
  garageId: string | null,
): ClaimDraft {
  const ownWords = draft.description
    .split('\n')
    .filter((line) => !line.startsWith(NOTE_START))
    .join('\n')
    .trim()
  return {
    ...draft,
    claimType: draft.claimType ?? 'accident',
    cause: draft.cause || 'collision',
    incidentDate: draft.incidentDate || scene.recordedAt.slice(0, 10),
    garageId: garageId ?? draft.garageId,
    description: [ownWords, sceneNote(scene)].filter(Boolean).join('\n'),
  }
}
