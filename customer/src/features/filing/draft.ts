import type { ClaimType, EstimateLine, Garage } from '@claimdesk/shared/api-types'

/** An estimate line with a stable key, so editing rows doesn't mix them up. */
export type DraftLine = EstimateLine & { rowId?: string }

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
  estimate: DraftLine[]
  documents: string[]
}

/** The most lines the API accepts in one estimate. */
const MAX_ESTIMATE_LINES = 50

/**
 * Add lines read from a quote. Rows still without an amount are dropped, and a line already
 * there isn't added twice, so scanning the same quote again can't double the estimate.
 */
export function addScannedLines(current: DraftLine[], scanned: EstimateLine[]): DraftLine[] {
  const filled = current.filter((line) => line.amount_inr > 0)
  const isNew = (line: EstimateLine) =>
    !filled.some(({ item, amount_inr }) => item === line.item && amount_inr === line.amount_inr)
  const added = scanned.filter(isNew).map((line) => ({ ...line, rowId: crypto.randomUUID() }))
  return [...filled, ...added].slice(0, MAX_ESTIMATE_LINES)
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

/** Whether the repair is cashless, which changes what the customer is asked for. */
export type RepairOptions = { cashless?: boolean }

const ESTIMATE_DOCUMENT = 'REPAIR_ESTIMATE'

/**
 * A cashless repair: the chosen garage is one of our partner (network) garages. It sends its
 * quotation to us and we settle with it directly, so the customer has no estimate to give.
 */
export function isCashless(draft: ClaimDraft, garage: Garage | undefined): boolean {
  return draft.claimType !== 'theft' && garage?.garage_id === draft.garageId && garage.network
}

/**
 * The steps for this kind of claim. A stolen car isn't going to a garage, so theft claims skip
 * the garage step; a cashless repair skips the estimate, which the garage sends us itself.
 */
export function stepsFor(
  claimType: ClaimType | null,
  { cashless = false }: RepairOptions = {},
): readonly StepId[] {
  return STEPS.filter(
    (step) => !(step === 'garage' && claimType === 'theft') && !(step === 'estimate' && cashless),
  )
}

/** The documents the customer sends: at a partner garage the garage sends the estimate. */
export function customerDocuments(
  required: string[],
  { cashless = false }: RepairOptions = {},
): string[] {
  return cashless ? required.filter((doc) => doc !== ESTIMATE_DOCUMENT) : required
}

/** The estimate lines the customer gives: none for theft, none when the garage quotes. */
export function customerEstimate(
  draft: ClaimDraft,
  { cashless = false }: RepairOptions = {},
): EstimateLine[] {
  return draft.claimType === 'theft' || cashless ? [] : draft.estimate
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
export function toClaimPayload(draft: ClaimDraft, repair: RepairOptions = {}) {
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
    documents_submitted: customerDocuments(draft.documents, repair).filter(
      (doc) => doc !== 'PHOTOS',
    ),
    estimate: customerEstimate(draft, repair).map(({ item, part_type, amount_inr }) => ({
      item: item.trim(),
      part_type,
      amount_inr,
    })),
  }
}

/** Lines that are complete enough to price, for the live preview. */
export function priceableLines(estimate: EstimateLine[]): EstimateLine[] {
  return estimate.filter((line) => line.item.trim() && line.amount_inr > 0)
}
