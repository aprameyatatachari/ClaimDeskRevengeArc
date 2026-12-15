import { screen } from '@testing-library/react'

import { makeSession } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { RegisterForm } from './RegisterForm'

async function fillIn(user: ReturnType<typeof renderWithProviders>['user'], password: string) {
  await user.type(screen.getByLabelText('Your name'), 'Rahul Verma')
  await user.type(screen.getByLabelText('Email'), 'rahul@example.test')
  await user.type(screen.getByLabelText('Password'), password)
  await user.type(screen.getByLabelText('Policy number'), 'MP-1001')
  await user.type(screen.getByLabelText('Vehicle registration number'), 'KA-01-AB-1234')
}

describe('RegisterForm', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('waits for a password of at least 10 characters', async () => {
    const { user } = renderWithProviders(<RegisterForm />)

    await fillIn(user, 'short')

    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled()
  })

  it('sends every field and stores the new session', async () => {
    const fetchMock = queueResponses({ status: 201, body: makeSession() })
    const { user, client } = renderWithProviders(<RegisterForm />)

    await fillIn(user, 'a-long-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/customer/register')
    expect(JSON.parse(init.body as string)).toEqual({
      full_name: 'Rahul Verma',
      email: 'rahul@example.test',
      password: 'a-long-password',
      policy_no: 'MP-1001',
      reg_no: 'KA-01-AB-1234',
    })
    await vi.waitFor(() => expect(client.getQueryData(['session'])).toBeTruthy())
  })

  it('explains when the policy is already on another account', async () => {
    queueResponses({ status: 409, body: { detail: 'That policy is already on another account.' } })
    const { user } = renderWithProviders(<RegisterForm />)

    await fillIn(user, 'a-long-password')
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('That policy is already on another account.')).toBeVisible()
  })
})
