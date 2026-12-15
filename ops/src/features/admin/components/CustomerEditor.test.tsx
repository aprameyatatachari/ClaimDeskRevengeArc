import { screen } from '@testing-library/react'

import { queueResponses, renderWithProviders } from '@/test/render'

import type { AdminCustomer } from '../api'
import { CustomerEditor } from './CustomerEditor'

const NEHA: AdminCustomer = {
  user_id: 'U-CUST-NEHA',
  email: 'neha@demo.claimdesk.test',
  full_name: 'Neha Kulkarni',
  is_active: true,
  is_locked: true,
  created_at: '2026-12-01T10:00:00',
  policy_nos: ['MP-1006'],
}

describe('CustomerEditor', () => {
  it('keeps the account’s last policy on it', () => {
    renderWithProviders(<CustomerEditor customer={NEHA} onDeleted={vi.fn()} />)

    expect(screen.queryByRole('button', { name: /Take MP-1006 off/ })).not.toBeInTheDocument()
  })

  it('shows a lock and resets the password once it is long enough', async () => {
    const fetchMock = queueResponses({ status: 200, body: { ...NEHA, is_locked: false } })
    const { user } = renderWithProviders(<CustomerEditor customer={NEHA} onDeleted={vi.fn()} />)
    const reset = screen.getByRole('button', { name: 'Reset password' })

    expect(screen.getByText(/locked after too many wrong passwords/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('New password'), 'short')
    expect(reset).toBeDisabled()
    await user.type(screen.getByLabelText('New password'), '-but-now-long')
    await user.click(reset)

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/admin/customers/U-CUST-NEHA')
    expect(JSON.parse(init.body as string)).toEqual({ password: 'short-but-now-long' })
  })

  it('shows the server’s reason when a policy is on another account', async () => {
    queueResponses({ status: 409, body: { detail: 'MP-1011 is on another account.' } })
    const { user } = renderWithProviders(<CustomerEditor customer={NEHA} onDeleted={vi.fn()} />)

    await user.type(screen.getByLabelText('Add a policy'), 'mp-1011')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('MP-1011 is on another account.')
  })
})
