import { screen } from '@testing-library/react'

import { makePayout } from '@/test/factories'
import { renderWithProviders } from '@/test/render'

import { Receipt } from './Receipt'

type ReceiptProps = Parameters<typeof Receipt>[0]

function renderReceipt(overrides: Partial<ReceiptProps> = {}) {
  return renderWithProviders(
    <Receipt
      payout={makePayout()}
      source="estimate"
      title="Your payout estimate"
      meta="Sample vehicle"
      compareKey="CLM-1"
      {...overrides}
    />,
  )
}

describe('Receipt', () => {
  it('shows every line with its depreciation and the final payout', () => {
    renderReceipt()

    expect(screen.getByText('Rear bumper')).toBeInTheDocument()
    expect(screen.getByText(/50% depreciation/)).toBeInTheDocument()
    expect(screen.getByText('−₹1,000')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Estimated payout ₹6,750')
  })

  it('labels example figures so they are never mistaken for a real estimate', () => {
    renderReceipt({ source: 'sample' })

    expect(screen.getByText('Example')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Example payout ₹6,750')
  })

  it('selects the second of two identically named items by its draft row ID', async () => {
    const select = vi.fn()
    const payout = makePayout()
    payout.lines = payout.lines.map((line) => ({ ...line, item: 'Bumper' }))
    const { user } = renderReceipt({ payout, rowIds: ['first', 'second'], onSelectRow: select })

    await user.click(screen.getByRole('button', { name: 'View estimate item 2, Bumper' }))

    expect(select).toHaveBeenCalledWith('second')
  })

  it('shows the approved amount beside the estimate once a handler approves', () => {
    renderReceipt({ approvedAmountInr: 6500 })

    expect(screen.getByText('Approved payout')).toBeInTheDocument()
    expect(screen.getByText('₹6,500')).toBeInTheDocument()
  })

  it('warns when the no-claim bonus is worth more than the claim', () => {
    renderReceipt({ ncbAtStakeInr: 7700 })

    expect(screen.getByText(/more than this claim pays/)).toHaveTextContent(
      'is worth ₹7,700 at renewal',
    )
  })

  it('stays quiet about the bonus when claiming is worth it', () => {
    renderReceipt({ ncbAtStakeInr: 2000 })

    expect(screen.queryByText(/at renewal/)).not.toBeInTheDocument()
  })

  it('explains theft payouts as the IDV less the deductible', () => {
    renderReceipt({ payout: makePayout({ method: 'theft', lines: [], payout_inr: 559000 }) })

    expect(screen.getByText(/For theft we pay your/)).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('₹5,59,000')
  })
})
