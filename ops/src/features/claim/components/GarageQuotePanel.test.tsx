import { screen } from '@testing-library/react'

import { makeOpsClaim } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { GarageQuotePanel } from './GarageQuotePanel'

const waiting = () => makeOpsClaim({ status: 'AWAITING_GARAGE_QUOTE', payout_pending: true })

describe('GarageQuotePanel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sends the quotation lines to the garage-quote endpoint', async () => {
    const fetchMock = queueResponses({ status: 200, body: makeOpsClaim() })
    const { user } = renderWithProviders(<GarageQuotePanel claim={waiting()} />)

    await user.type(screen.getByLabelText('Line 1'), 'Front bumper')
    await user.type(screen.getByLabelText('Line 1 amount in rupees'), '9000')
    await user.click(screen.getByRole('button', { name: 'Save quotation and run the rules' }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/ops/claims/CL-0115/garage-quote')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body as string)).toEqual({
      estimate: [{ item: 'Front bumper', part_type: 'metal', amount_inr: 9000 }],
    })
  })

  it('does not send an empty quotation', async () => {
    const fetchMock = queueResponses()
    const { user } = renderWithProviders(<GarageQuotePanel claim={waiting()} />)

    await user.click(screen.getByRole('button', { name: 'Save quotation and run the rules' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Add at least one line')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
