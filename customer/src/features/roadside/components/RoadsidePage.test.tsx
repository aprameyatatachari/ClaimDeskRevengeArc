import { screen } from '@testing-library/react'
import { Route, Routes, useLocation } from 'react-router'

import { makeSession } from '@/test/factories'
import { renderWithProviders } from '@/test/render'

import { RoadsidePage } from './RoadsidePage'

const GARAGES = [
  { garage_id: 'G-01', name: 'Silk Board Motors', city: 'Bengaluru', network: true },
  { garage_id: 'G-02', name: 'Corner Garage', city: 'Bengaluru', network: false },
  { garage_id: 'G-09', name: 'Marina Autos', city: 'Chennai', network: true },
]
const IN_CHENNAI = { coords: { latitude: 13.05, longitude: 80.2, accuracy: 20 } }

function stubLocation(answer: 'found' | 'refused') {
  const getCurrentPosition = vi.fn((found: PositionCallback, refused: PositionErrorCallback) =>
    answer === 'found'
      ? found(IN_CHENNAI as GeolocationPosition)
      : refused({ code: 1 } as GeolocationPositionError),
  )
  vi.stubGlobal('navigator', Object.assign(navigator, { geolocation: { getCurrentPosition } }))
}

function FilingStub() {
  const { scenePhotos } = useLocation().state as { scenePhotos: File[] }
  return <p>Filing with {scenePhotos.length} photo</p>
}

function renderPage() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(GARAGES), { status: 200 }))),
  )
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<RoadsidePage session={makeSession()} />} />
      <Route path="/claims/new" element={<FilingStub />} />
    </Routes>,
  )
}

const savedDraft = () =>
  JSON.parse(localStorage.getItem('claimdesk.draft.MP-1006') ?? '{}') as Record<string, unknown>

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('RoadsidePage', () => {
  it('puts emergency calls one tap away', () => {
    renderPage()

    expect(screen.getByRole('link', { name: /Call 112/ })).toHaveAttribute('href', 'tel:112')
    expect(screen.getByRole('link', { name: /Call 1033/ })).toHaveAttribute('href', 'tel:1033')
  })

  it('saves the place at once and lists cashless garages near it', async () => {
    stubLocation('found')
    const { user } = renderPage()
    expect(await screen.findByText('Silk Board Motors')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Save time and place' }))

    expect(await screen.findByText(/with your location/)).toBeInTheDocument()
    expect(savedDraft().description).toContain('13.05000, 80.20000')
    expect(screen.getByText('Marina Autos')).toBeInTheDocument()
    expect(screen.queryByText('Silk Board Motors')).not.toBeInTheDocument()
  })

  it('still keeps the time when the location is refused', async () => {
    stubLocation('refused')
    const { user } = renderPage()

    await user.click(screen.getByRole('button', { name: 'Save time and place' }))

    expect(await screen.findByText(/didn’t share its location/)).toBeInTheDocument()
    expect(savedDraft().claimType).toBe('accident')
  })

  it('carries photos and the chosen garage into the claim', async () => {
    const { user } = renderPage()
    await user.upload(
      screen.getByLabelText('Add damage photos'),
      new File(['x'], 'door.jpg', { type: 'image/jpeg' }),
    )
    await user.click(await screen.findByRole('radio', { name: 'Silk Board Motors' }))

    await user.click(screen.getByRole('button', { name: 'Continue to my claim' }))

    expect(screen.getByText('Filing with 1 photo')).toBeInTheDocument()
    expect(savedDraft().garageId).toBe('G-01')
  })
})
