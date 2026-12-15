import { screen } from '@testing-library/react'

import { makeSession } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { SignInForm } from './SignInForm'

describe('SignInForm', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the button disabled until email and password are entered', async () => {
    const { user } = renderWithProviders(<SignInForm />)
    const submit = screen.getByRole('button', { name: 'Sign in' })

    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Email'), 'neha@demo.claimdesk.test')
    await user.type(screen.getByLabelText('Password'), 'secret')
    expect(submit).toBeEnabled()
  })

  it('signs in with a demo account and stores the session', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeSession() })
    const { user, client } = renderWithProviders(<SignInForm />)

    await user.click(screen.getByRole('button', { name: 'Neha · Baleno' }))
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
      email: 'neha@demo.claimdesk.test',
      password: 'claimdesk-demo',
    })
    await vi.waitFor(() =>
      expect(client.getQueryData(['session'])).toMatchObject({ ncb_at_stake_inr: 7700 }),
    )
  })

  it("shows the server's reason when the password is wrong", async () => {
    queueResponses({
      status: 401,
      body: { detail: "That email and password don't match an account." },
    })
    const { user } = renderWithProviders(<SignInForm />)

    await user.type(screen.getByLabelText('Email'), 'neha@demo.claimdesk.test')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(
      await screen.findByText("That email and password don't match an account."),
    ).toBeInTheDocument()
  })
})
