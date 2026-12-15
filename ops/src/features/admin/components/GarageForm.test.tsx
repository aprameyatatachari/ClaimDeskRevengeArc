import { screen } from '@testing-library/react'

import { queueResponses, renderWithProviders } from '@/test/render'

import type { AdminGarage } from '../api'
import { GarageForm } from './GarageForm'

const USED_GARAGE: AdminGarage = {
  garage_id: 'G-01',
  name: 'Koramangala Motors',
  city: 'Bengaluru',
  network: true,
  active: true,
  claims: 3,
}

describe('GarageForm', () => {
  it('asks for a name and city before adding', async () => {
    const fetchMock = queueResponses()
    const { user } = renderWithProviders(<GarageForm garage={null} onDone={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Add garage' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Enter the garage name.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('adds a garage and hands back to the table', async () => {
    const fetchMock = queueResponses({
      status: 201,
      body: { ...USED_GARAGE, garage_id: 'G-29', name: 'Hadapsar Car Care', claims: 0 },
    })
    const onDone = vi.fn()
    const { user } = renderWithProviders(<GarageForm garage={null} onDone={onDone} />)

    await user.type(screen.getByLabelText('Name'), 'Hadapsar Car Care')
    await user.type(screen.getByLabelText('City'), 'Pune')
    await user.click(screen.getByRole('button', { name: 'Add garage' }))

    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'Hadapsar Car Care',
      city: 'Pune',
      network: true,
    })
  })

  it('warns that a used garage stays on its old claims before removing it', async () => {
    const fetchMock = queueResponses({ status: 200, body: { garage_id: 'G-01', deleted: false } })
    const { user } = renderWithProviders(<GarageForm garage={USED_GARAGE} onDone={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('It stays on its 3 existing claims')
    await user.click(screen.getByRole('button', { name: 'Remove garage' }))

    await vi.waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/garages/G-01',
        expect.objectContaining({ method: 'DELETE' }),
      ),
    )
  })

  it('offers to bring back a removed garage', async () => {
    const fetchMock = queueResponses({ status: 200, body: USED_GARAGE })
    const { user } = renderWithProviders(
      <GarageForm garage={{ ...USED_GARAGE, active: false }} onDone={vi.fn()} />,
    )

    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Bring back' }))

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toMatchObject({ active: true })
  })
})
