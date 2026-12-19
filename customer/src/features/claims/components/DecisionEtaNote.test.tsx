import { render, screen } from '@testing-library/react'

import type { DecisionEta } from '../types'
import { DecisionEtaNote } from './DecisionEtaNote'

const ETA: DecisionEta = {
  expected_at: '2026-12-20T16:00:00',
  latest_at: '2026-12-21T10:00:00',
  basis: 'history',
  sample_size: 12,
  is_overdue: false,
}

describe('DecisionEtaNote', () => {
  it('gives the likely time and what it is based on', () => {
    render(<DecisionEtaNote eta={ETA} />)

    expect(screen.getByText(/^Decision likely around 20 Dec/)).toBeInTheDocument()
    expect(screen.getByText(/^Based on our last 12 reviews/)).toBeInTheDocument()
  })

  it('quotes the 48-hour promise when there is too little history', () => {
    render(<DecisionEtaNote eta={{ ...ETA, basis: 'promise', sample_size: 2 }} />)

    expect(screen.getByText(/^Decision expected by 20 Dec/)).toBeInTheDocument()
    expect(screen.queryByText(/Based on/)).not.toBeInTheDocument()
  })

  it('says it is taking longer instead of quoting a time that has passed', () => {
    render(<DecisionEtaNote eta={{ ...ETA, is_overdue: true }} />)

    expect(screen.getByText(/taking longer than most/)).toBeInTheDocument()
    expect(screen.queryByText(/20 Dec/)).not.toBeInTheDocument()
  })
})
