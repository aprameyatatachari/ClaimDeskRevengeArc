import { screen } from '@testing-library/react'

import { renderWithProviders } from '@/test/render'

import { NcbWarningDialog } from './NcbWarningDialog'

function renderDialog() {
  const onSend = vi.fn()
  const onCancel = vi.fn()
  const view = renderWithProviders(
    <NcbWarningDialog
      open
      payoutInr={3300}
      ncbAtStakeInr={4000}
      onSend={onSend}
      onCancel={onCancel}
    />,
  )
  return { ...view, onSend, onCancel }
}

describe('NcbWarningDialog', () => {
  it('compares the payout with the bonus and the difference', () => {
    renderDialog()

    expect(screen.getByText('₹3,300')).toBeInTheDocument()
    expect(screen.getByText('₹4,000')).toBeInTheDocument()
    expect(screen.getByText('₹700')).toBeInTheDocument()
  })

  it('sends the claim when the customer chooses to claim anyway', async () => {
    const { user, onSend } = renderDialog()

    await user.click(screen.getByRole('button', { name: 'Send anyway' }))

    expect(onSend).toHaveBeenCalledOnce()
  })

  it('does not send when the customer keeps the bonus', async () => {
    const { user, onSend, onCancel } = renderDialog()

    await user.click(screen.getByRole('button', { name: "Keep my bonus, don't send" }))

    expect(onCancel).toHaveBeenCalledOnce()
    expect(onSend).not.toHaveBeenCalled()
  })
})
