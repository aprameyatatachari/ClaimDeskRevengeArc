import { screen } from '@testing-library/react'

import { queueResponses, renderWithProviders } from '@/test/render'

import { AssistantPage } from './AssistantPage'

const ENABLED = { status: 200, body: { enabled: true, model: 'test-model' } }

describe('AssistantPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('points to the claim form when the assistant is off', async () => {
    queueResponses({ status: 200, body: { enabled: false, model: null } })
    renderWithProviders(<AssistantPage />)

    expect(await screen.findByRole('link', { name: 'Use the claim form' })).toHaveAttribute(
      'href',
      '/claims/new',
    )
  })

  it('sends a message and shows the reply with what it checked', async () => {
    const fetchMock = queueResponses(ENABLED, {
      status: 200,
      body: {
        conversation_id: 'conv-1',
        reply: 'Sorry to hear that. When did it happen?',
        tool_calls: [{ name: 'get_my_policy', arguments: {}, result: {}, ok: true }],
        filed_claim_id: null,
      },
    })
    const { user } = renderWithProviders(<AssistantPage />)

    await user.type(await screen.findByLabelText('Your message'), 'Someone hit my car{Enter}')

    expect(await screen.findByText('Sorry to hear that. When did it happen?')).toBeInTheDocument()
    expect(screen.getByText('Looked up your policy')).toBeInTheDocument()
    expect(screen.getByText('Someone hit my car')).toBeInTheDocument()
    expect(JSON.parse(fetchMock.mock.calls[1][1].body as string)).toEqual({
      conversation_id: null,
      message: 'Someone hit my car',
    })
  })

  it('asks the questions one at a time and sends the answers together', async () => {
    const fetchMock = queueResponses(
      ENABLED,
      {
        status: 200,
        body: {
          conversation_id: 'conv-1',
          reply: 'Sorry to hear that.\nQ: When did it happen?\nQ: Which garage?',
          tool_calls: [],
          filed_claim_id: null,
        },
      },
      {
        status: 200,
        body: { conversation_id: 'conv-1', reply: 'Thanks.', tool_calls: [], filed_claim_id: null },
      },
    )
    const { user } = renderWithProviders(<AssistantPage />)

    await user.type(await screen.findByLabelText('Your message'), 'Bumper hit{Enter}')

    expect(await screen.findByText('When did it happen?')).toBeInTheDocument()
    expect(screen.queryByText('Which garage?')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Answer question 1 of 2'), 'Last night{Enter}')

    expect(screen.getByText('Which garage?')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await user.type(screen.getByLabelText('Answer question 2 of 2'), 'Silk Board{Enter}')

    await screen.findByText('Thanks.')
    expect(screen.getByText('Last night')).toBeInTheDocument()
    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string).message).toBe(
      '1. When did it happen?\nAnswer: Last night\n\n2. Which garage?\nAnswer: Silk Board',
    )
  })

  it('shows the cashless message once the claim is filed', async () => {
    const note =
      'We have filed your claim and your payout status will be updated once we have the quotation from our partner garage.'
    queueResponses(ENABLED, {
      status: 200,
      body: {
        conversation_id: 'conv-1',
        reply: 'Filed.',
        tool_calls: [
          {
            name: 'file_claim',
            arguments: {},
            result: { claim_id: 'CL-0120', tell_the_customer: note },
            ok: true,
          },
        ],
        filed_claim_id: 'CL-0120',
      },
    })
    const { user } = renderWithProviders(<AssistantPage />)

    await user.type(await screen.findByLabelText('Your message'), 'Yes, file it{Enter}')

    expect(await screen.findByText(note)).toBeInTheDocument()
  })

  it('continues the same conversation with the next message', async () => {
    const reply = (text: string) => ({
      status: 200,
      body: { conversation_id: 'conv-1', reply: text, tool_calls: [], filed_claim_id: null },
    })
    const fetchMock = queueResponses(ENABLED, reply('When?'), reply('Thanks.'))
    const { user } = renderWithProviders(<AssistantPage />)

    await user.type(await screen.findByLabelText('Your message'), 'Bumper hit{Enter}')
    await screen.findByText('When?')
    await user.type(screen.getByLabelText('Your message'), 'Last night{Enter}')
    await screen.findByText('Thanks.')

    expect(JSON.parse(fetchMock.mock.calls[2][1].body as string).conversation_id).toBe('conv-1')
  })

  it('links to the filed claim so the customer can add photos', async () => {
    queueResponses(ENABLED, {
      status: 200,
      body: {
        conversation_id: 'conv-1',
        reply: 'Done.',
        tool_calls: [],
        filed_claim_id: 'CL-0121',
      },
    })
    const { user } = renderWithProviders(<AssistantPage />)

    await user.type(await screen.findByLabelText('Your message'), 'Yes, file it{Enter}')

    expect(await screen.findByRole('link', { name: /open my claim/i })).toHaveAttribute(
      'href',
      '/claims/CL-0121',
    )
  })

  it('puts the message back in the box when it fails to send', async () => {
    queueResponses(ENABLED, { status: 502, body: { detail: "Couldn't reach the AI model." } })
    const { user } = renderWithProviders(<AssistantPage />)

    await user.type(await screen.findByLabelText('Your message'), 'Hello{Enter}')

    expect(await screen.findByRole('alert')).toHaveTextContent("That didn't send.")
    expect(screen.getByLabelText('Your message')).toHaveValue('Hello')
  })
})
