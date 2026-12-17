import type { ClaimSummary, CustomerStatusKey } from './types'

const FINISHED: ReadonlySet<CustomerStatusKey> = new Set([
  'settled',
  'rejected',
  'closed',
  'withdrawn',
])

/** Whether a claim is still moving: anything not paid out, refused or ended. */
export function isOpen(status: CustomerStatusKey) {
  return !FINISHED.has(status)
}

const homeRank = (claim: ClaimSummary) => {
  if (!isOpen(claim.status)) return 2
  return claim.next_action.owner === 'customer' ? 0 : 1
}

/**
 * Claims in the order a customer should read them: the ones waiting on them,
 * then the ones we are working on, then the finished ones. Order within each
 * group is kept as the server sent it.
 */
export function orderForHome(claims: readonly ClaimSummary[]): ClaimSummary[] {
  return claims
    .map((claim, position) => ({ claim, position }))
    .sort((a, b) => homeRank(a.claim) - homeRank(b.claim) || a.position - b.position)
    .map(({ claim }) => claim)
}

/** The road every claim travels, as the customer sees it. */
export const JOURNEY_STAGES = ['Filed', 'With garage', 'In review', 'Approved', 'Paid'] as const

const STAGE_OF: Partial<Record<CustomerStatusKey, number>> = {
  needs_documents: 0,
  with_garage: 1,
  under_review: 2,
  decision_needed: 2,
  approved: 3,
  settled: 4,
}

/**
 * Where a claim is on the road. A refused, closed or withdrawn claim left the
 * road early, so it has no stage.
 */
export function journeyStage(status: CustomerStatusKey): { index: number; leftRoad: boolean } {
  const index = STAGE_OF[status]
  return index === undefined ? { index: -1, leftRoad: true } : { index, leftRoad: false }
}
