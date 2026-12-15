import { screen } from '@testing-library/react'

import { renderWithProviders } from '@/test/render'

import { SignInPage } from './SignInPage'

describe('SignInPage', () => {
  it('opens on sign-in by default', () => {
    renderWithProviders(<SignInPage />, { route: '/sign-in' })

    expect(screen.getByRole('tab', { name: 'Sign in' })).toHaveAttribute('aria-selected', 'true')
  })

  it('opens on the register tab when the landing page sends people to create an account', () => {
    renderWithProviders(<SignInPage />, { route: '/sign-in?tab=register' })

    expect(screen.getByRole('tab', { name: 'Create account' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
})
