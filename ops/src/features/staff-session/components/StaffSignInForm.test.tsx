import { screen } from '@testing-library/react'

import { queueResponses, renderWithProviders } from '@/test/render'

import { STAFF_SESSION_KEY } from '../api'
import { StaffSignInForm } from './StaffSignInForm'

const ADMIN = {
  user_id: 'U-STAFF-ADMIN',
  email: 'admin@claimdesk.test',
  full_name: 'Meera Nair',
  role: 'admin',
}

describe('StaffSignInForm', () => {
  it('keeps the button off until both fields are filled', async () => {
    const { user } = renderWithProviders(<StaffSignInForm />)
    const submit = screen.getByRole('button', { name: 'Sign in' })

    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Work email'), 'admin@claimdesk.test')
    await user.type(screen.getByLabelText('Password'), 'secret')

    expect(submit).toBeEnabled()
  })

  it('signs in and stores the session', async () => {
    const fetchMock = queueResponses({ status: 200, body: ADMIN })
    const { user, client } = renderWithProviders(<StaffSignInForm />)

    await user.click(screen.getByRole('button', { name: 'Meera · Admin' }))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await vi.waitFor(() => expect(client.getQueryData(STAFF_SESSION_KEY)).toEqual(ADMIN))
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/staff/session',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('shows the server message when the password is wrong', async () => {
    queueResponses({
      status: 401,
      body: { detail: "That email and password don't match an account." },
    })
    const { user } = renderWithProviders(<StaffSignInForm />)

    await user.type(screen.getByLabelText('Work email'), 'ops@claimdesk.test')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText("That email and password don't match an account.")).toBeVisible()
  })
})
