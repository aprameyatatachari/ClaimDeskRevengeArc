import type { ClaimType, EstimateLine } from '@claimdesk/shared/api-types'

import { EMPTY_DRAFT, type ClaimDraft } from './draft'

/** A filed claim's answers, in the shape the form sends them (from the take-back API). */
export type ClaimAnswers = {
  claim_type: ClaimType
  incident_date: string
  garage_id: string | null
  description: string
  declarations: {
    driver_had_valid_licence: boolean
    alcohol_involved: boolean
    commercial_use: boolean
    cause: string
  }
  documents_submitted: string[]
  estimate: EstimateLine[]
}

/** What the filing form is opened with after a claim is taken back to edit. */
export type ReopenedClaim = { takenBackFrom: string; photos: File[] }

/** Turn a taken-back claim's answers into a draft the filing form can edit. */
export function draftFromAnswers(answers: ClaimAnswers): ClaimDraft {
  const { declarations } = answers
  return {
    ...EMPTY_DRAFT,
    claimType: answers.claim_type,
    incidentDate: answers.incident_date,
    cause: declarations.cause,
    description: answers.description,
    hadValidLicence: declarations.driver_had_valid_licence,
    alcoholInvolved: declarations.alcohol_involved,
    commercialUse: declarations.commercial_use,
    garageId: answers.garage_id,
    estimate: answers.estimate.map((line) => ({ ...line, rowId: crypto.randomUUID() })),
    documents: answers.documents_submitted,
  }
}

/** Read the reopened claim from router state, ignoring anything that isn't one. */
export function readReopenedClaim(state: unknown): ReopenedClaim | null {
  if (typeof state !== 'object' || state === null || !('reopened' in state)) return null
  const reopened = (state as { reopened: unknown }).reopened
  if (typeof reopened !== 'object' || reopened === null) return null
  const { takenBackFrom, photos } = reopened as Partial<ReopenedClaim>
  if (typeof takenBackFrom !== 'string' || !Array.isArray(photos)) return null
  return { takenBackFrom, photos: photos.filter((photo) => photo instanceof File) }
}

/** Photos taken in roadside mode, handed to the filing form through router state. */
export type ScenePhotos = { scenePhotos: File[] }

/** Read roadside photos from router state, or null when the form wasn't opened from there. */
export function readScenePhotos(state: unknown): File[] | null {
  if (typeof state !== 'object' || state === null || !('scenePhotos' in state)) return null
  const { scenePhotos } = state as { scenePhotos: unknown }
  if (!Array.isArray(scenePhotos)) return null
  return scenePhotos.filter((photo) => photo instanceof File)
}
