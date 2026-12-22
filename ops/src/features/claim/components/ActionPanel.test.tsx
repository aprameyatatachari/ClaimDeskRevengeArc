import { screen } from '@testing-library/react'

import { makeOpsClaim } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { ActionPanel } from './ActionPanel'

describe('ActionPanel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('previews the public message and keeps the internal note private', async () => {
    const { user } = renderWithProviders(<ActionPanel claim={makeOpsClaim()} />)
    await user.type(screen.getByLabelText('Internal note · ops only'), 'Private inspection.')
    await user.type(screen.getByLabelText('Message to the customer'), 'Please add a photo.')
    const ticket = screen.getByRole('region', { name: 'Customer preview' })
    expect(ticket).toHaveTextContent('Please add a photo.')
    expect(ticket).not.toHaveTextContent('Private inspection.')
  })

  it('fills the message from a template, ready to edit before sending', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeOpsClaim() })
    const { user } = renderWithProviders(<ActionPanel claim={makeOpsClaim()} />)

    await user.click(screen.getByRole('button', { name: 'Reported some days later' }))

    const message = screen.getByLabelText<HTMLTextAreaElement>('Message to the customer')
    expect(message.value).toContain('more than a week after')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('saves an internal note on its own', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeOpsClaim() })
    const { user } = renderWithProviders(<ActionPanel claim={makeOpsClaim()} />)

    await user.type(screen.getByLabelText('Internal note · ops only'), 'Called the garage.')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/ops/claims/CL-0115')
    expect(init.method).toBe('PATCH')
    expect(JSON.parse(init.body as string)).toEqual({ internal_note: 'Called the garage.' })
  })

  it('does not send an empty update', async () => {
    const fetchMock = queueResponses()
    const { user } = renderWithProviders(<ActionPanel claim={makeOpsClaim()} />)

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose a new status or write a message or note.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('tells ops that decisions go to senior review', () => {
    renderWithProviders(
      <ActionPanel
        claim={makeOpsClaim({
          can_decide: false,
          allowed_transitions: ['SENIOR_REVIEW', 'DOCS_PENDING'],
        })}
      />,
    )

    expect(screen.getByText(/Decisions and amounts need senior ops/)).toBeVisible()
  })

  it('asks for a tag before escalating', async () => {
    const fetchMock = queueResponses()
    const { user } = renderWithProviders(
      <ActionPanel
        claim={makeOpsClaim()}
        initialForm={{
          status: 'SENIOR_REVIEW',
          approvedAmount: '',
          requestedDocuments: [],
          publicMessage: '',
          internalNote: '',
          escalationTag: '',
        }}
      />,
    )

    expect(screen.getByLabelText('Why senior review (required)')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Move to SENIOR_REVIEW' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Tag why the claim needs senior review.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('explains that a final status can only take notes', () => {
    renderWithProviders(
      <ActionPanel claim={makeOpsClaim({ status: 'SETTLED', allowed_transitions: [] })} />,
    )

    expect(screen.getByText('SETTLED is final. You can still add a note.')).toBeInTheDocument()
  })
})
