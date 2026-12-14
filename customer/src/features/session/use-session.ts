import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { endSession, fetchSession, SESSION_KEY, startSession } from './api'

export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: 60_000 })
}

export function useSignIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ policyNo, regNo }: { policyNo: string; regNo: string }) =>
      startSession(policyNo, regNo),
    onSuccess: (session) => queryClient.setQueryData(SESSION_KEY, session),
  })
}

export function useSignOut() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: endSession,
    onSuccess: () => {
      queryClient.clear()
      queryClient.setQueryData(SESSION_KEY, null)
    },
  })
}
