import { workWaiting } from './work-waiting'

describe('workWaiting', () => {
  it('groups open claims by who has to move next, largest first', () => {
    const waiting = workWaiting({
      MANUAL_REVIEW: 2,
      SENIOR_REVIEW: 1,
      DOCS_PENDING: 4,
      AWAITING_GARAGE_QUOTE: 1,
      SETTLED: 9,
    })

    expect(waiting).toEqual([
      { party: 'customer', label: 'The customer', value: 4 },
      { party: 'reviewer', label: 'A reviewer', value: 3 },
      { party: 'garage', label: 'A partner garage', value: 1 },
    ])
  })

  it('reports zero for everyone when nothing is open', () => {
    expect(workWaiting({}).map((entry) => entry.value)).toEqual([0, 0, 0])
  })
})
