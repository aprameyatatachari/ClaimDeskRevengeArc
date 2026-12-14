import { screen } from '@testing-library/react'

import { makeQueue, makeRow } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { QueuePage } from './QueuePage'

describe('QueuePage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lists claims in the Needs action view with their exact status and SLA', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeQueue([makeRow()]) })
    renderWithProviders(<QueuePage />)

    expect(await screen.findByRole('link', { name: 'CL-0115' })).toBeInTheDocument()
    expect(screen.getByText('MANUAL_REVIEW')).toBeInTheDocument()
    expect(screen.getByText('Breached')).toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0][0])).toContain('view=needs_action')
  })

  it('explains an empty view instead of showing a blank table', async () => {
    queueResponses({ status: 200, body: makeQueue([]) })
    renderWithProviders(<QueuePage />)

    expect(await screen.findByText(/Every claim that needs a person has one/)).toBeInTheDocument()
  })

  it('switches saved view when a tab is chosen', async () => {
    const empty = { status: 200, body: makeQueue([]) }
    const fetchMock = queueResponses({ status: 200, body: makeQueue([makeRow()]) }, empty, empty)
    const { user } = renderWithProviders(<QueuePage />)

    await user.click(await screen.findByRole('button', { name: /SLA risk/ }))

    await vi.waitFor(() => expect(String(fetchMock.mock.lastCall?.[0])).toContain('view=sla_risk'))
  })
})
