import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  endStaffSession,
  fetchStaffSession,
  STAFF_SESSION_KEY,
  startStaffSession,
  type Staff,
} from './api'
import { hasRoleAtLeast } from './roles'
import type { StaffRole } from './api'

export function useStaffSession() {
  return useQuery({ queryKey: STAFF_SESSION_KEY, queryFn: fetchStaffSession, staleTime: 60_000 })
}

/** The signed-in staff member. Only use below the sign-in guard, where one always exists. */
export function useStaff(): Staff {
  const { data } = useStaffSession()
  if (!data) throw new Error('useStaff was called outside the signed-in part of the app')
  return data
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
      queryClient.clear()
      queryClient.setQueryData(STAFF_SESSION_KEY, null)
    },
  })
}
