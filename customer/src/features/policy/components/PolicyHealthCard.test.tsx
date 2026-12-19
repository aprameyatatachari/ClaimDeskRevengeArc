import { screen } from '@testing-library/react'

import { makePolicy, makePolicyHealth } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { PolicyHealthCard } from './PolicyHealthCard'

afterEach(() => vi.unstubAllGlobals())

describe('PolicyHealthCard', () => {
  it('shows the cover left, bonus value, zero-dep claims and renewal', async () => {
    queueResponses({
      status: 200,
      body: makePolicyHealth({
        idv_used_inr: 140_000,
        idv_left_inr: 420_000,
        approved_claims_this_year: 1,
        zero_dep_claims_left: 1,
      }),
    })
    renderWithProviders(<PolicyHealthCard policy={makePolicy()} />)

    expect(await screen.findByText('₹4,20,000')).toBeInTheDocument()
    expect(screen.getByText('₹1,40,000 paid on 1 claim')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: "25% of this year's cover used" })).toBeVisible()
    expect(screen.getByText('Worth ₹4,200 off your renewal')).toBeInTheDocument()
    expect(screen.getByText('1 of 2 claims left')).toBeInTheDocument()
    expect(screen.getByText('in 109 days')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Check before you file' })).toHaveAttribute(
      'href',
      '/should-i-claim',
    )
  })

  it("shows the policy's own figures while this year's usage loads", () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    )
    renderWithProviders(<PolicyHealthCard policy={makePolicy({ idv_inr: 560_000 })} />)

    expect(screen.getByText('₹5,60,000')).toBeInTheDocument()
    expect(screen.getByText('35%')).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it("keeps the policy's own figures and drops the details when usage can't load", async () => {
    queueResponses({ status: 500, body: { detail: 'Something went wrong.' } })
    renderWithProviders(<PolicyHealthCard policy={makePolicy({ idv_inr: 560_000 })} />)

    expect(screen.getByText('₹5,60,000')).toBeInTheDocument()
    await vi.waitFor(() =>
      expect(document.querySelector('[data-slot="skeleton"]')).not.toBeInTheDocument(),
    )
    expect(screen.queryByText(/off your renewal/)).not.toBeInTheDocument()
  })
})
