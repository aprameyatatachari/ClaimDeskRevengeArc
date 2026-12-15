import { screen } from '@testing-library/react'

import { makeSession } from '@/test/factories'
import { renderWithProviders } from '@/test/render'

import { PolicySwitcher } from './PolicySwitcher'

describe('PolicySwitcher', () => {
  it('shows only the registration when the account has one policy', () => {
    renderWithProviders(<PolicySwitcher session={makeSession()} />)

    expect(screen.queryByRole('combobox', { name: 'Vehicle' })).not.toBeInTheDocument()
    expect(screen.getByText(makeSession().policy.vehicle.reg_no)).toBeVisible()
  })

  it('offers every vehicle when the account has several', () => {
    const session = makeSession({
      policies: [
        ...makeSession().policies,
        { policy_no: 'MP-1001', make_model: 'Hyundai i20', reg_no: 'KA-01-AB-1234' },
      ],
    })

    renderWithProviders(<PolicySwitcher session={session} />)

    expect(screen.getByRole('combobox', { name: 'Vehicle' })).toBeVisible()
  })
})
