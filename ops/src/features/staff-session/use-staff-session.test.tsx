import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { STAFF_SESSION_KEY } from './api'
import { StaffContext } from './staff-context'
import { useStaff, useStaffSession, useStaffSignOut } from './use-staff-session'

const ADMIN = {
  user_id: 'U-STAFF-ADMIN',
  email: 'admin@claimdesk.test',
  full_name: 'Meera Nair',
  role: 'admin',
}

// The same shape as the app: a guard that reads the session, and a menu below it that
// needs a signed-in person and holds the sign-out button.
function Menu() {
  const staff = useStaff()
  const signOut = useStaffSignOut()
  return <button onClick={() => signOut.mutate()}>Sign out {staff.full_name}</button>
}

function Guard() {
  const session = useStaffSession()
  if (!session.data) return <p>Signed out</p>
  return (
    <StaffContext value={session.data}>
      <Menu />
    </StaffContext>
  )
}

describe('useStaffSignOut', () => {
  it('takes the signed-in screens away and drops other data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(STAFF_SESSION_KEY, ADMIN)
    client.setQueryData(['queue'], { rows: [] })
    render(
      <QueryClientProvider client={client}>
        <Guard />
      </QueryClientProvider>,
    )

    await userEvent.click(screen.getByRole('button', { name: 'Sign out Meera Nair' }))

    expect(await screen.findByText('Signed out')).toBeInTheDocument()
    expect(client.getQueryData(['queue'])).toBeUndefined()
  })
})
