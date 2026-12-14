import { screen } from '@testing-library/react'

import { makePayout } from '@/test/factories'
import { renderWithProviders } from '@/test/render'

import { PayoutReceipt } from './PayoutReceipt'

describe('PayoutReceipt', () => {
  it('shows every line with its depreciation and the final payout', () => {
    renderWithProviders(<PayoutReceipt payout={makePayout()} />)

    expect(screen.getByText('Rear bumper')).toBeInTheDocument()
    expect(screen.getByText(/50% depreciation/)).toBeInTheDocument()
    expect(screen.getByText('−₹1,000')).toBeInTheDocument()
    expect(screen.getByText('₹6,750')).toBeInTheDocument()
  })

  it('warns when the no-claim bonus is worth more than the claim', () => {
    renderWithProviders(<PayoutReceipt payout={makePayout()} ncbAtStakeInr={7700} />)

    expect(screen.getByText(/is worth ₹7,700 at renewal/)).toBeInTheDocument()
  })

  it('stays quiet about the bonus when claiming is worth it', () => {
    renderWithProviders(<PayoutReceipt payout={makePayout()} ncbAtStakeInr={2000} />)

    expect(screen.queryByText(/at renewal/)).not.toBeInTheDocument()
  })

  it('explains theft payouts as the IDV less the deductible', () => {
    renderWithProviders(
      <PayoutReceipt payout={makePayout({ method: 'theft', lines: [], payout_inr: 559000 })} />,
    )

    expect(screen.getByText(/For theft we pay your/)).toBeInTheDocument()
    expect(screen.getByText('₹5,59,000')).toBeInTheDocument()
  })
})
