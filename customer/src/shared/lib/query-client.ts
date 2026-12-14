import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@claimdesk/shared/http'

const NO_RETRY_STATUSES = new Set([401, 403, 404, 409, 422])
const MAX_RETRIES = 2

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Ops may change the claim in another window: refresh when the tab regains focus.
      refetchOnWindowFocus: true,
      staleTime: 10_000,
      retry: (failureCount, error) =>
        !(error instanceof ApiError && NO_RETRY_STATUSES.has(error.status)) &&
        failureCount < MAX_RETRIES,
    },
  },
})
