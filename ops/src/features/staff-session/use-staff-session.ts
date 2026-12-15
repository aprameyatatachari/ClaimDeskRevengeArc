import { useContext } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  endStaffSession,
  fetchStaffSession,
  STAFF_SESSION_KEY,
  startStaffSession,
  type Staff,
} from './api'
import { hasRoleAtLeast } from './roles'
import { StaffContext } from './staff-context'
import type { StaffRole } from './api'

export function useStaffSession() {
  return useQuery({ queryKey: STAFF_SESSION_KEY, queryFn: fetchStaffSession, staleTime: 60_000 })
}

/** The signed-in staff member. Only use below the sign-in guard, where one always exists. */
export function useStaff(): Staff {
  const staff = useContext(StaffContext)
  if (!staff) throw new Error('useStaff was called outside the signed-in part of the app')
  return staff
}

/** True when the signed-in person's role is at or above `minimum`. */
export function useHasRole(minimum: StaffRole): boolean {
  return hasRoleAtLeast(useStaff().role, minimum)
}

export function useStaffSignIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      startStaffSession(email, password),
    onSuccess: (staff) => queryClient.setQueryData(STAFF_SESSION_KEY, staff),
  })
}

export function useStaffSignOut() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: endStaffSession,
    onSuccess: () => {
      // Set the session first and keep its query: clear() would leave screens watching a
      // query that is no longer in the cache, so the guard never hears the session ended.
      queryClient.setQueryData(STAFF_SESSION_KEY, null)
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== STAFF_SESSION_KEY[0],
      })
    },
  })
}
