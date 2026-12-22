import { screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router'

import { makeClaim } from '@/test/factories'
import { queueResponses, renderWithProviders } from '@/test/render'

import { TakeBackPanel } from './TakeBackPanel'

const ANSWERS = {
  claim_type: 'accident',
  incident_date: '2026-12-11',
  garage_id: 'G-01',
  description: 'Reversed into a pole.',
  declarations: {
    driver_had_valid_licence: true,
    alcohol_involved: false,
    commercial_use: false,
    cause: 'collision',
  },
  documents_submitted: ['RC'],
  estimate: [],
}

/** An API timestamp (naive local time) `minutes` from now. */
function minutesFromNow(minutes: number): string {
  const moment = new Date(Date.now() + minutes * 60_000)
  return new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString().slice(0, 19)
}

function FilingStub() {
  const state = useLocation().state as { reopened: { takenBackFrom: string } }
  return <p>Filing form for {state.reopened.takenBackFrom}</p>
}

function renderPanel(minutesLeft: number) {
  const claim = makeClaim({ photos: [], take_back_until: minutesFromNow(minutesLeft) })
  return renderWithProviders(
    <Routes>
      <Route
        path="/"
        element={
          <TakeBackPanel claim={{ ...claim, take_back_until: claim.take_back_until ?? '' }} />
        }
      />
      <Route path="/claims/new" element={<FilingStub />} />
    </Routes>,
  )
}

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('TakeBackPanel', () => {
  it('says how long is left to take the claim back', () => {
    renderPanel(4.5)

    expect(screen.getByText('5 more minutes')).toBeInTheDocument()
  })

  it('shows nothing once the window has closed', () => {
    renderPanel(-1)

    expect(screen.queryByRole('heading', { name: 'Spotted a mistake?' })).not.toBeInTheDocument()
  })

  it('asks first, then reopens the answers in the filing form', async () => {
    const fetchMock = queueResponses({
      status: 200,
      body: { claim: makeClaim({ status: 'withdrawn' }), draft: ANSWERS },
    })
    const { user } = renderPanel(8)

    await user.click(screen.getByRole('button', { name: 'Take back and edit' }))
    await user.click(screen.getByRole('button', { name: 'Take back and edit' }))

    expect(await screen.findByText('Filing form for CL-0201')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/customer/claims/CL-0201/take-back',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(JSON.parse(localStorage.getItem('claimdesk.draft.MP-1006') ?? '{}')).toMatchObject({
      claimType: 'accident',
      description: 'Reversed into a pole.',
    })
  })

  it('keeps the claim and explains when taking it back fails', async () => {
    queueResponses({ status: 409, body: { detail: 'Claim CL-0201 can no longer be taken back.' } })
    const { user } = renderPanel(8)

    await user.click(screen.getByRole('button', { name: 'Take back and edit' }))
    await user.click(screen.getByRole('button', { name: 'Take back and edit' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('can no longer be taken back')
  })
})
