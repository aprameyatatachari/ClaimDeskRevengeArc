import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ClaimRoad } from './ClaimRoad'

describe('ClaimRoad', () => {
  it('says which stage an open claim has reached', () => {
    render(<ClaimRoad status="under_review" />)
    expect(screen.getByText('Stage 3 of 5: In review.')).toBeInTheDocument()
  })

  it('says a refused claim has ended rather than placing it on the road', () => {
    render(<ClaimRoad status="rejected" />)
    expect(screen.getByText('This claim has ended.')).toBeInTheDocument()
  })
})
