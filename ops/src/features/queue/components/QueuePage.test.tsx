import { screen, within } from '@testing-library/react'

import { makeQueue, makeRow } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { QueuePage } from './QueuePage'

describe('QueuePage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lists claims in the Needs action view with their exact status and SLA', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeQueue([makeRow()]) })
    renderWithProviders(<QueuePage />)

    expect(await screen.findByRole('link', { name: 'CL-0115' })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Claims' })
    expect(within(table).getByText('MANUAL_REVIEW')).toBeInTheDocument()
    expect(within(table).getByText('Breached')).toBeInTheDocument()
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

  it('restores the selected claim from the address and moves with j and k', async () => {
    const rows = [makeRow(), makeRow({ claim_id: 'CL-0116' }), makeRow({ claim_id: 'CL-0117' })]
    queueResponses({ status: 200, body: makeQueue(rows) })
    const { user } = renderWithProviders(<QueuePage />, { route: '/?ticket=CL-0116' })
    const selectedRow = () =>
      screen.getAllByRole('row').find((row) => row.getAttribute('aria-current') === 'true')

    await screen.findByRole('link', { name: 'CL-0116' })
    expect(selectedRow()).toHaveTextContent('CL-0116')

    await user.keyboard('j')
    expect(selectedRow()).toHaveTextContent('CL-0117')
    await user.keyboard('k')
    await user.keyboard('k')
    expect(selectedRow()).toHaveTextContent('CL-0115')
  })
})
