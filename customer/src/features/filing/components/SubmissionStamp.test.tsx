import { act, screen } from '@testing-library/react'

import { renderWithProviders } from '@/test/render'

import { SubmissionStamp } from './SubmissionStamp'

const STAMP_SETTLED_MS = 450

/** Report full motion instead of the reduced motion the test setup reports by default. */
function allowMotion() {
  const reduced = window.matchMedia
  window.matchMedia = (query: string) => ({
    ...reduced(query),
    matches: query.includes('no-preference'),
  })
  return () => {
    window.matchMedia = reduced
  }
}

describe('SubmissionStamp', () => {
  it('shows the claim reference and the way onward straight away', () => {
    renderWithProviders(<SubmissionStamp claimId="CLM-1042" onDone={vi.fn()} />)

    expect(screen.getByText('CLM-1042')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to my claim now' })).toHaveFocus()
  })

  it('opens the claim at once when motion is reduced', () => {
    const onDone = vi.fn()
    renderWithProviders(<SubmissionStamp claimId="CLM-1042" onDone={onDone} />)

    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('opens the claim once when the stamp is skipped before it settles', async () => {
    const restoreMotion = allowMotion()
    const onDone = vi.fn()
    const { user } = renderWithProviders(<SubmissionStamp claimId="CLM-1042" onDone={onDone} />)

    await user.click(screen.getByRole('button', { name: 'Go to my claim now' }))
    await act(() => new Promise((resolve) => setTimeout(resolve, STAMP_SETTLED_MS + 200)))
    await user.click(screen.getByRole('button', { name: 'Go to my claim now' }))

    expect(onDone).toHaveBeenCalledTimes(1)
    restoreMotion()
  })

  it('opens the claim by itself once the stamp settles', async () => {
    const restoreMotion = allowMotion()
    const onDone = vi.fn()
    renderWithProviders(<SubmissionStamp claimId="CLM-1042" onDone={onDone} />)

    expect(onDone).not.toHaveBeenCalled()
    await act(() => new Promise((resolve) => setTimeout(resolve, STAMP_SETTLED_MS + 200)))

    expect(onDone).toHaveBeenCalledTimes(1)
    restoreMotion()
  })
})
