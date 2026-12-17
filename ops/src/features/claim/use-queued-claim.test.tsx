import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'

import { makeQueue, makeRow } from '@/test/factories'

import { useQueuedClaim } from './use-queued-claim'

function withClient(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

describe('useQueuedClaim', () => {
  it('finds the claim in whichever queue view already loaded it', () => {
    const client = new QueryClient()
    client.setQueryData(['queue', { view: 'needs_action' }], makeQueue([makeRow()]))
    client.setQueryData(
      ['queue', { view: 'all' }],
      makeQueue([makeRow({ claim_id: 'CL-0200', holder_first_name: 'Ravi' })]),
    )
    const { result } = renderHook(() => useQueuedClaim('CL-0200'), { wrapper: withClient(client) })
    expect(result.current?.holder_first_name).toBe('Ravi')
  })

  it('finds nothing before any queue has loaded', () => {
    const { result } = renderHook(() => useQueuedClaim('CL-0200'), {
      wrapper: withClient(new QueryClient()),
    })
    expect(result.current).toBeUndefined()
  })
})
