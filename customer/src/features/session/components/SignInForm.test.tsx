import { screen } from '@testing-library/react'

import { makePolicy } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { SignInForm } from './SignInForm'

describe('SignInForm', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the button disabled until both numbers are entered', async () => {
    const { user } = renderWithProviders(<SignInForm />)
    const submit = screen.getByRole('button', { name: 'Find my policy' })

    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Policy number'), 'MP-1006')
    await user.type(screen.getByLabelText('Car registration number'), 'KA03LM4321')
    expect(submit).toBeEnabled()
  })

  it('sends both numbers and stores the session', async () => {
    const fetchMock = queueResponses({
      status: 200,
      body: { policy: makePolicy(), ncb_at_stake_inr: 7700 },
    })
    const { user, client } = renderWithProviders(<SignInForm />)

    await user.click(screen.getByRole('button', { name: 'Neha · Baleno' }))
    await user.click(screen.getByRole('button', { name: 'Find my policy' }))

    expect(JSON.parse(fetchMock.mock.calls[0][1].body as string)).toEqual({
      policy_no: 'MP-1006',
      reg_no: 'KA-03-LM-4321',
    })
    await vi.waitFor(() =>
      expect(client.getQueryData(['session'])).toMatchObject({ ncb_at_stake_inr: 7700 }),
    )
  })

  it("shows the server's reason when the numbers don't match", async () => {
    queueResponses({ status: 401, body: { detail: "That policy and registration don't match." } })
    const { user } = renderWithProviders(<SignInForm />)

    await user.type(screen.getByLabelText('Policy number'), 'MP-1006')
    await user.type(screen.getByLabelText('Car registration number'), 'XX')
    await user.click(screen.getByRole('button', { name: 'Find my policy' }))

    expect(await screen.findByText("That policy and registration don't match.")).toBeInTheDocument()
  })
})
