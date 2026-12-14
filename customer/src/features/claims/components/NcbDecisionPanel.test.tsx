import { screen } from '@testing-library/react'

import { makeClaim } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { NcbDecisionPanel } from './NcbDecisionPanel'

describe('NcbDecisionPanel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('compares the payout with the bonus and the difference', () => {
    renderWithProviders(<NcbDecisionPanel claim={makeClaim()} />)

    expect(screen.getByText('₹6,750')).toBeInTheDocument()
    expect(screen.getByText('₹7,700')).toBeInTheDocument()
    expect(screen.getByText('₹950')).toBeInTheDocument()
  })

  it("sends the customer's choice to keep the bonus", async () => {
    const fetchMock = queueResponses({
      status: 200,
      body: makeClaim({ needs_ncb_decision: false }),
    })
    const { user } = renderWithProviders(<NcbDecisionPanel claim={makeClaim()} />)

    await user.click(screen.getByRole('button', { name: 'Keep my bonus, withdraw claim' }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    expect(fetchMock.mock.calls[0][0]).toBe('/api/customer/claims/CL-0201/ncb-decision')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({ choice: 'withdraw' })
  })
})
