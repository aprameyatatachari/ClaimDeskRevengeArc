import { describe, expect, it } from 'vitest'

import { withLeavingRows } from './queue-motion'
import type { QueueRow } from './types'

const row = (claimId: string) => ({ claim_id: claimId }) as QueueRow
const summary = (display: ReturnType<typeof withLeavingRows>) =>
  display.map(({ row: { claim_id }, isLeaving }) => (isLeaving ? `-${claim_id}` : claim_id))

describe('withLeavingRows', () => {
  it('keeps a row that dropped out in the place it held', () => {
    const before = [row('A'), row('B'), row('C')]
    expect(summary(withLeavingRows(before, [row('A'), row('C')]))).toEqual(['A', '-B', 'C'])
  })

  it('keeps a dropped first row at the top', () => {
    expect(summary(withLeavingRows([row('A'), row('B')], [row('B')]))).toEqual(['-A', 'B'])
  })

  it('shows new and reordered rows as they now stand', () => {
    const before = [row('A'), row('B')]
    expect(summary(withLeavingRows(before, [row('C'), row('B'), row('A')]))).toEqual([
      'C',
      'B',
      'A',
    ])
  })

  it('keeps several dropped rows in their original order', () => {
    const before = [row('A'), row('B'), row('C'), row('D')]
    expect(summary(withLeavingRows(before, [row('D')]))).toEqual(['-A', '-B', '-C', 'D'])
  })

  it('draws nothing for an empty queue that stays empty', () => {
    expect(withLeavingRows([], [])).toEqual([])
  })

  it('does not change the rows it is given', () => {
    const before = [row('A'), row('B')]
    const next = [row('B')]
    withLeavingRows(before, next)
    expect(before).toHaveLength(2)
    expect(next).toHaveLength(1)
  })
})
