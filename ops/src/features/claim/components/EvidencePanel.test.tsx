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

  it('flags only photos taken before the incident, and says so above them', () => {
    const photo = { filename: 'door.jpg', media_type: 'image/jpeg', size_bytes: 1, url: '/p' }
    const uploaded_at = '2026-12-09T10:00:00'
    const claim = makeOpsClaim({
      photos: [
        {
          ...photo,
          photo_id: 1,
          uploaded_at,
          taken_at: '2026-11-20T09:00:00',
          date_check: 'before_incident',
        },
        { ...photo, photo_id: 2, uploaded_at, taken_at: '2026-12-08T18:30:00', date_check: 'ok' },
        { ...photo, photo_id: 3, uploaded_at, taken_at: null, date_check: 'unknown' },
      ],
    })
    render(<EvidencePanel claim={claim} />)

    expect(screen.getByText(/1 photo was taken before the incident on 8 Dec/)).toBeInTheDocument()
    expect(screen.getByText(/^Before the incident · 20 Nov/)).toBeInTheDocument()
    expect(screen.getByText(/^Taken 8 Dec/)).toBeInTheDocument()
    expect(screen.getByText('No date in the file')).toBeInTheDocument()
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
