import { render, screen } from '@testing-library/react'

import { makeOpsClaim } from '@/test/factories'

import { EvidencePanel } from './EvidencePanel'

const base = makeOpsClaim()

describe('EvidencePanel', () => {
  it('sums up clean declarations and documents in one line each', () => {
    render(<EvidencePanel claim={base} />)
    expect(screen.getByText(/valid licence, no alcohol, private use/)).toBeInTheDocument()
    expect(screen.getByText(/1 of 1 in/)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Declaration problems' })).not.toBeInTheDocument()
  })

  it('calls out only the declarations that need a look', () => {
    const claim = makeOpsClaim({
      declarations: { ...base.declarations, alcohol_involved: true, commercial_use: true },
    })
    render(<EvidencePanel claim={claim} />)
    const problems = screen.getByRole('list', { name: 'Declaration problems' })
    expect(problems).toHaveTextContent('Alcohol involved')
    expect(problems).toHaveTextContent('Commercial use')
    expect(problems).not.toHaveTextContent('licence')
  })

  it('lists only the missing documents', () => {
    const claim = makeOpsClaim({
      documents: { required: ['RC', 'DL'], submitted: ['RC'], missing: ['DL'] },
    })
    render(<EvidencePanel claim={claim} />)
    expect(screen.getByRole('list', { name: 'Missing documents' })).toHaveTextContent('Missing')
    expect(screen.getByText(/1 of 2 in/)).toBeInTheDocument()
  })
})
