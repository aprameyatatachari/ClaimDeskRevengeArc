import type { ClaimType, EstimateLine } from '@claimdesk/shared/api-types'

/** Everything the customer has typed so far. Photos live in memory only (files can't be stored). */
export type ClaimDraft = {
  claimType: ClaimType | null
  incidentDate: string
  cause: string
  description: string
  hadValidLicence: boolean | null
  alcoholInvolved: boolean | null
  commercialUse: boolean | null
  garageId: string | null
  estimate: EstimateLine[]
  documents: string[]
}

export const EMPTY_DRAFT: ClaimDraft = {
  claimType: null,
  incidentDate: '',
  cause: '',
  description: '',
  hadValidLicence: null,
  alcoholInvolved: null,
  commercialUse: null,
  garageId: null,
  estimate: [],
  documents: [],
}

export const CAUSES: { value: string; label: string; covered: boolean }[] = [
  { value: 'collision', label: 'Collision with a vehicle or object', covered: true },
  { value: 'hit_and_run', label: 'Hit while parked, other party gone', covered: true },
  { value: 'theft', label: 'Car or parts stolen', covered: true },
  { value: 'flood', label: 'Flood or waterlogging', covered: true },
  { value: 'fire', label: 'Fire', covered: true },
  { value: 'vandalism', label: 'Vandalism or riots', covered: true },
  { value: 'falling_object', label: 'Falling tree or object', covered: true },
  { value: 'mechanical_breakdown', label: 'Mechanical breakdown', covered: false },
  { value: 'electrical_breakdown', label: 'Electrical breakdown', covered: false },
  { value: 'wear_and_tear', label: 'Wear and tear', covered: false },
]

/** The cause most people mean when they pick a claim type. */
export const DEFAULT_CAUSE: Record<ClaimType, string> = {
  accident: 'collision',
  theft: 'theft',
  flood: 'flood',
  glass: 'collision',
}

export const STEPS = ['what', 'garage', 'estimate', 'documents', 'review'] as const
export type StepId = (typeof STEPS)[number]

/**
 * The steps for this kind of claim. A stolen car isn't going to a garage, so theft claims skip
 * the garage step entirely.
 */
export function stepsFor(claimType: ClaimType | null): readonly StepId[] {
  return claimType === 'theft' ? STEPS.filter((step) => step !== 'garage') : STEPS
}

export const STEP_TITLES: Record<StepId, string> = {
  what: 'What happened',
  garage: 'Garage',
  estimate: 'Repair estimate',
  documents: 'Documents and photos',
  review: 'Check and send',
}

/** Problems that stop the customer leaving a step. Empty means the step is done. */
export function stepProblems(step: StepId, draft: ClaimDraft, today: string): string[] {
  const problems: string[] = []
  if (step === 'what') {
    if (!draft.claimType) problems.push('Choose what happened.')
    if (!draft.incidentDate) problems.push('Add the date it happened.')
    else if (draft.incidentDate > today) problems.push("The date can't be in the future.")
    if (!draft.cause) problems.push('Choose the cause.')
    if (
      draft.hadValidLicence === null ||
      draft.alcoholInvolved === null ||
      draft.commercialUse === null
    )
      problems.push('Answer the three questions about the driver and the car.')
  }
  if (step === 'garage' && !draft.garageId) problems.push('Choose the garage repairing your car.')
  if (step === 'estimate' && draft.claimType !== 'theft') {
    if (draft.estimate.some((line) => !line.item.trim() || !(line.amount_inr > 0)))
      problems.push('Every estimate line needs a part name and an amount above ₹0.')
  }
  return problems
}

/** The JSON body for POST /api/customer/claims. Call only once every step is done. */
export function toClaimPayload(draft: ClaimDraft) {
  return {
    claim_type: draft.claimType,
    incident_date: draft.incidentDate,
    // A garage picked before switching to theft must not be sent with the claim.
    garage_id: draft.claimType === 'theft' ? null : draft.garageId,
    description: draft.description.trim(),
    declarations: {
      driver_had_valid_licence: draft.hadValidLicence ?? false,
      alcohol_involved: draft.alcoholInvolved ?? false,
      commercial_use: draft.commercialUse ?? false,
      cause: draft.cause,
    },
    documents_submitted: draft.documents.filter((doc) => doc !== 'PHOTOS'),
    estimate:
      draft.claimType === 'theft'
        ? []
        : draft.estimate.map((line) => ({ ...line, item: line.item.trim() })),
  }
}

/** Lines that are complete enough to price, for the live preview. */
export function priceableLines(estimate: EstimateLine[]): EstimateLine[] {
  return estimate.filter((line) => line.item.trim() && line.amount_inr > 0)
}
