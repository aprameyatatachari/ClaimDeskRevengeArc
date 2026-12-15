import type { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@claimdesk/shared/http'
import { STAFF_SESSION_KEY } from '@/features/staff-session'

/**
 * When any request answers 401 (the session expired or the account was switched off),
 * forget the signed-in person so the sign-in page shows instead of a broken screen.
 */
export function signOutOnUnauthorized(queryClient: QueryClient): void {
  const forget = (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      queryClient.setQueryData(STAFF_SESSION_KEY, null)
    }
  }
  queryClient.getQueryCache().config.onError = forget
  queryClient.getMutationCache().config.onError = forget
}
