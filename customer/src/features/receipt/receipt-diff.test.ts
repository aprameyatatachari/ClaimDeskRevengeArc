import { makePayout } from '@/test/factories'

import { diffPayout, snapshotPayout } from './receipt-diff'

describe('diffPayout', () => {
  it('reports nothing for the first payout a receipt sees', () => {
    const next = snapshotPayout('CLM-1', makePayout())

    expect(diffPayout(null, next)).toEqual({ changedKeys: [], totalChanged: false })
  })

  it('reports the changed line and total within the same claim', () => {
    const before = makePayout()
    const after = makePayout()
    after.lines = after.lines.map((line, index) =>
      index === 0 ? { ...line, amount_inr: line.amount_inr + 500 } : line,
    )
    after.payout_inr = before.payout_inr + 250

    const diff = diffPayout(
      snapshotPayout('CLM-1', before, ['a', 'b']),
      snapshotPayout('CLM-1', after, ['a', 'b']),
    )

    expect(diff).toEqual({ changedKeys: ['a'], totalChanged: true })
  })

  it('never compares payouts that belong to different claims', () => {
    const diff = diffPayout(
      snapshotPayout('CLM-1', makePayout({ payout_inr: 100 })),
      snapshotPayout('CLM-2', makePayout({ payout_inr: 900 })),
    )

    expect(diff).toEqual({ changedKeys: [], totalChanged: false })
  })
})
