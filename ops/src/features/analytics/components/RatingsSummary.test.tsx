import { screen } from '@testing-library/react'

import { renderWithProviders } from '@/test/render'

import { RatingsSummary } from './RatingsSummary'

const NONE = {
  rated_claims: 0,
  rateable_claims: 4,
  average_score: null,
  by_score: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
  latest_low: [],
}

describe('RatingsSummary', () => {
  it('says so when nobody has rated yet, instead of showing a zero', () => {
    renderWithProviders(<RatingsSummary satisfaction={NONE} />)

    expect(screen.getByText('No ratings yet.')).toBeInTheDocument()
  })

  it('shows the average and links each low rating to its claim', () => {
    renderWithProviders(
      <RatingsSummary
        satisfaction={{
          ...NONE,
          rated_claims: 2,
          average_score: 3,
          by_score: { ...NONE.by_score, '1': 1, '5': 1 },
          latest_low: [
            { claim_id: 'CL-0104', score: 1, comment: 'Slow.', rated_at: '2026-12-19T10:00:00' },
          ],
        }}
      />,
    )

    expect(screen.getByText('3.0')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'CL-0104' })).toHaveAttribute('href', '/claims/CL-0104')
    expect(screen.getByText('“Slow.”')).toBeInTheDocument()
  })
})
