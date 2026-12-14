import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { PostingAnimation } from './PostingAnimation'

const claim = { claim_id: 'CL-0118', claim_type: 'accident' as const, estimated_payable_inr: 7700 }

describe('PostingAnimation', () => {
  it('tells the customer their claim is on its way', () => {
    render(<PostingAnimation claim={claim} onDone={() => {}} />)

    expect(screen.getByRole('dialog', { name: 'Claim CL-0118 is on its way' })).toBeInTheDocument()
  })

  it('moves on by itself when motion is reduced', async () => {
    const onDone = vi.fn()
    render(<PostingAnimation claim={claim} onDone={onDone} />)

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1), { timeout: 3000 })
  })

  it('plays the scene it was given', () => {
    const { container } = render(<PostingAnimation claim={claim} onDone={() => {}} scene="tube" />)

    expect(container.querySelector('[data-scene="tube"]')).not.toBeNull()
  })

  it('remembers the scene so the next filing shows a different one', () => {
    window.sessionStorage.clear()
    render(<PostingAnimation claim={claim} onDone={() => {}} scene="plane" />)

    expect(window.sessionStorage.getItem('claimdesk.lastPostingScene')).toBe('plane')
  })

  it('lets the customer skip straight to the claim, only once', async () => {
    const onDone = vi.fn()
    render(<PostingAnimation claim={claim} onDone={onDone} />)

    const skip = screen.getByRole('button', { name: 'Go to my claim now' })
    expect(skip).toHaveFocus()
    await userEvent.click(skip)
    await userEvent.click(skip)

    expect(onDone).toHaveBeenCalledTimes(1)
  })
})
