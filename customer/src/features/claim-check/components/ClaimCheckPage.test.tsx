import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router'

import { makePayout, makeSession } from '@/test/factories'
import { renderWithProviders } from '@/test/render'

import { ClaimCheckPage } from './ClaimCheckPage'

/** Answer every preview with this payout against a ₹4,000 bonus. */
function stubPreview(payoutInr: number) {
  const body = {
    payout: makePayout({ payout_inr: payoutInr }),
    payout_pending: false,
    ncb_at_stake_inr: 4000,
    ncb_advisory: payoutInr < 4000,
    policy_active: true,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))),
  )
}

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<ClaimCheckPage session={makeSession()} />} />
      <Route path="/claims/new" element={<p>Filing form</p>} />
    </Routes>,
  )
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('ClaimCheckPage', () => {
  it('advises paying yourself when the bonus is worth more', async () => {
    stubPreview(3300)
    const { user } = renderPage()

    await user.type(screen.getByLabelText('Amount (₹)'), '4300')

    expect(await screen.findByText('Paying yourself looks better')).toBeInTheDocument()
    expect(screen.getByText('₹700')).toBeInTheDocument()
  })

  it('carries the answers into a new claim', async () => {
    stubPreview(12_000)
    const { user } = renderPage()
    await user.type(screen.getByLabelText('Amount (₹)'), '13000')
    await screen.findByText('Claiming leaves you better off')

    await user.click(screen.getByRole('button', { name: 'Start a claim' }))

    expect(screen.getByText('Filing form')).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('claimdesk.draft.MP-1006') ?? '{}')).toMatchObject({
      claimType: 'accident',
      estimate: [{ item: 'Repair', amount_inr: 13_000 }],
    })
  })
})
