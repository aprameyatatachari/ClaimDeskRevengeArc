import { describe, expect, it } from 'vitest'
import { isOpen, journeyStage, orderForHome } from './claim-journey'
import type { ClaimSummary, CustomerStatusKey } from './types'

const claim = (
  claimId: string,
  status: CustomerStatusKey,
  owner: ClaimSummary['next_action']['owner'] = 'ops',
): ClaimSummary =>
  ({
    claim_id: claimId,
    status,
    next_action: { owner, title: 'Next', due_at: null },
  }) as unknown as ClaimSummary

describe('orderForHome', () => {
  it('puts claims waiting on the customer first and finished claims last', () => {
    const ordered = orderForHome([
      claim('CL-1', 'settled', 'none'),
      claim('CL-2', 'under_review'),
      claim('CL-3', 'approved', 'customer'),
    ])
    expect(ordered.map((c) => c.claim_id)).toEqual(['CL-3', 'CL-2', 'CL-1'])
  })

  it('keeps the server order within a group', () => {
    const ordered = orderForHome([
      claim('CL-1', 'with_garage'),
      claim('CL-2', 'under_review'),
      claim('CL-3', 'with_garage'),
    ])
    expect(ordered.map((c) => c.claim_id)).toEqual(['CL-1', 'CL-2', 'CL-3'])
  })

  it('does not change the list it was given', () => {
    const claims = [claim('CL-1', 'settled', 'none'), claim('CL-2', 'needs_documents', 'customer')]
    orderForHome(claims)
    expect(claims[0].claim_id).toBe('CL-1')
  })

  it('handles no claims', () => {
    expect(orderForHome([])).toEqual([])
  })
})

describe('journeyStage', () => {
  it.each([
    ['needs_documents', 0],
    ['with_garage', 1],
    ['under_review', 2],
    ['decision_needed', 2],
    ['approved', 3],
    ['settled', 4],
  ] as const)('places %s at stage %i', (status, index) => {
    expect(journeyStage(status)).toEqual({ index, leftRoad: false })
  })

  it.each(['rejected', 'closed', 'withdrawn'] as const)(
    'takes a %s claim off the road',
    (status) => {
      expect(journeyStage(status)).toEqual({ index: -1, leftRoad: true })
    },
  )
})

describe('isOpen', () => {
  it('treats paid, refused and ended claims as finished', () => {
    expect(isOpen('settled')).toBe(false)
    expect(isOpen('rejected')).toBe(false)
    expect(isOpen('approved')).toBe(true)
  })
})
