import { render, screen } from '@testing-library/react'

import { PayoutPendingNote } from './PayoutPendingNote'

describe('PayoutPendingNote', () => {
  it('says a filed cashless claim waits for the partner garage quotation', () => {
    render(<PayoutPendingNote cashless isFiled />)

    expect(
      screen.getByText(
        'We have filed your claim and your payout status will be updated once we have the quotation from our partner garage.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText(/₹0/)).not.toBeInTheDocument()
  })

  it('asks for the repair estimate elsewhere', () => {
    render(<PayoutPendingNote cashless={false} isFiled={false} />)

    expect(
      screen.getByText('Your payout will be confirmed once the repair estimate is provided.'),
    ).toBeInTheDocument()
  })
})
