import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'

/**
 * Render inside the providers the app uses, with retries off so errors show at once.
 * `route` is the address the page is opened at.
 */
export function renderWithProviders(ui: ReactElement, { route = '/' }: { route?: string } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return {
    user: userEvent.setup(),
    client,
    ...render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

/** Replace fetch with one that answers each call with the next queued response. */
export function queueResponses(...responses: { status: number; body: unknown }[]) {
  const fetchMock = vi.fn()
  responses.forEach(({ status, body }) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status })),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
