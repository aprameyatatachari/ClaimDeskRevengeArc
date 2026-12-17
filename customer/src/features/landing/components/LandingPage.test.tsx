import { screen } from '@testing-library/react'

import { renderWithProviders } from '@/test/render'

import { LandingPage } from './LandingPage'

const receiptTotal = () => screen.getByRole('status')

describe('LandingPage', () => {
  it('links the opening scene to policy access and the live estimate', () => {
    renderWithProviders(<LandingPage />)
    expect(screen.getByRole('link', { name: 'Scroll to policy access' })).toHaveAttribute(
      'href',
      '#policy',
    )
    expect(screen.getByLabelText('Policy number')).toBeEnabled()
    expect(screen.getByRole('heading', { name: 'ClaimDesk.' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Find your policy' })).toHaveAttribute(
      'href',
      '#policy',
    )
    expect(screen.getByRole('link', { name: 'Payout preview' })).toHaveAttribute(
      'href',
      '#estimate',
    )
  })

  it('offers both ways in', () => {
    renderWithProviders(<LandingPage />)

    const create = screen.getAllByRole('link', { name: 'Create your account' })
    const signIn = screen.getAllByRole('link', { name: 'Sign in' })
    expect(create[0]).toHaveAttribute('href', '/sign-in?tab=register')
    expect(signIn[0]).toHaveAttribute('href', '/sign-in')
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
