import { screen } from '@testing-library/react'

import { renderWithProviders } from '@/test/render'

import { LandingPage } from './LandingPage'

const receiptTotal = () => screen.getByRole('status')

describe('LandingPage', () => {
  it('opens with the promise and both working actions', () => {
    renderWithProviders(<LandingPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'See how your claim adds up.' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Start a claim' })).toHaveAttribute(
      'href',
      '/claims/new',
    )
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/sign-in')
  })

  it('carries a policy number into account creation', async () => {
    const { user } = renderWithProviders(<LandingPage />)

    await user.type(screen.getByLabelText('Policy number'), 'MP-1001')

    expect(screen.getByLabelText('Policy number')).toHaveValue('MP-1001')
    expect(screen.getByRole('button', { name: 'Create your account' })).toBeEnabled()
  })

  it('labels the sample figures as an example', () => {
    renderWithProviders(<LandingPage />)

    expect(screen.getByText('Example')).toBeInTheDocument()
    expect(receiptTotal()).toHaveTextContent('Example payout')
  })

  it('changes status, owner and instruction together on the handover slip', async () => {
    const { user } = renderWithProviders(<LandingPage />)
    const slip = screen.getByRole('article', { name: 'Handover slip' })

    await user.click(screen.getByRole('radio', { name: 'Garage quote' }))

    expect(slip).toHaveTextContent('With the garage')
    expect(slip).toHaveTextContent('Partner garage')
    expect(slip).toHaveTextContent('Nothing to do meanwhile')
  })

  it('reprices the receipt for each example claim and for zero-dep', async () => {
    const { user } = renderWithProviders(<LandingPage />)

    expect(receiptTotal()).toHaveTextContent('₹24,875')
    await user.click(screen.getByRole('tab', { name: 'Cracked windscreen' }))
    expect(receiptTotal()).toHaveTextContent('₹11,700')
    await user.click(screen.getByRole('tab', { name: 'Front-end hit' }))
    await user.click(screen.getByLabelText('With the zero-depreciation add-on'))
    expect(receiptTotal()).toHaveTextContent('₹33,500')
  })

  it('warns when the bonus is worth more than a small claim pays', async () => {
    const { user } = renderWithProviders(<LandingPage />)

    expect(screen.queryByText(/more than this claim pays/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Scraped bumper' }))

    expect(screen.getByText(/more than this claim pays/)).toBeInTheDocument()
  })
})
