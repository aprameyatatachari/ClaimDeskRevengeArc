import { screen } from '@testing-library/react'

import { makeClaim } from '@/test/factories'
import { renderWithProviders } from '@/test/render'

import { RatingPanel } from './RatingPanel'

afterEach(() => vi.unstubAllGlobals())

describe('RatingPanel', () => {
  it('sends the score and comment', async () => {
    const claim = makeClaim({ can_rate: true })
    const rating = { score: 4, comment: 'Quick.', rated_at: '2026-12-19T10:00:00' }
    const fetchMock = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ...claim, rating }), { status: 200 })),
    )
    vi.stubGlobal('fetch', fetchMock)
    const { user } = renderWithProviders(<RatingPanel claim={claim} />)
    expect(screen.queryByRole('button', { name: 'Send my answer' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Good$/ }))
    await user.type(screen.getByLabelText('What made it good? (optional)'), ' Quick. ')
    await user.click(screen.getByRole('button', { name: 'Send my answer' }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe(`/api/customer/claims/${claim.claim_id}/rating`)
    expect(JSON.parse(init.body as string)).toEqual({ score: 4, comment: 'Quick.' })
  })

  it('shows the answer given and lets it be changed', async () => {
    const rating = { score: 2, comment: 'Slow.', rated_at: '2026-12-19T10:00:00' }
    const { user } = renderWithProviders(
      <RatingPanel claim={makeClaim({ can_rate: true, rating })} />,
    )
    expect(screen.getByText(/You rated this claim 2 of 5, poor/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Change my answer' }))

    expect(screen.getByRole('radio', { name: '2 Poor' })).toBeChecked()
    expect(screen.getByDisplayValue('Slow.')).toBeInTheDocument()
  })
})
