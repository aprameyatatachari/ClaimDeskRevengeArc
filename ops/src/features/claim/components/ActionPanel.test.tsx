import { screen } from '@testing-library/react'

import { makeOpsClaim } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { ActionPanel } from './ActionPanel'

describe('ActionPanel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('saves an internal note on its own', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeOpsClaim() })
    const { user } = renderWithProviders(<ActionPanel claim={makeOpsClaim()} />)

    await user.type(screen.getByLabelText('Internal note'), 'Called the garage.')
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

  it('explains that a final status can only take notes', () => {
    renderWithProviders(
      <ActionPanel claim={makeOpsClaim({ status: 'SETTLED', allowed_transitions: [] })} />,
    )

    expect(screen.getByText('SETTLED is final. You can still add a note.')).toBeInTheDocument()
  })
})
