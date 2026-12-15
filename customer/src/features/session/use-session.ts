import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  addPolicy,
  endSession,
  fetchSession,
  register,
  SESSION_KEY,
  startSession,
  switchPolicy,
  type Registration,
  type Session,
} from './api'

export function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: 60_000 })
}

/** Store a new session; when the policy changed, drop everything cached for the old one. */
function useOpenSession() {
  const queryClient = useQueryClient()
  return (session: Session) => {
    const previous = queryClient.getQueryData<Session | null>(SESSION_KEY)
    queryClient.setQueryData(SESSION_KEY, session)
    // Claims and previews belong to one policy; keep only the session itself.
    if (previous && previous.policy.policy_no !== session.policy.policy_no)
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] })
  }
}

export function useSignIn() {
  const open = useOpenSession()
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      startSession(email, password),
    onSuccess: open,
  })
}

export function useRegister() {
  const open = useOpenSession()
  return useMutation({ mutationFn: (details: Registration) => register(details), onSuccess: open })
}

export function useAddPolicy() {
  const open = useOpenSession()
  return useMutation({
    mutationFn: ({ policyNo, regNo }: { policyNo: string; regNo: string }) =>
      addPolicy(policyNo, regNo),
    onSuccess: open,
  })
}

export function useSwitchPolicy() {
  const open = useOpenSession()
  return useMutation({ mutationFn: switchPolicy, onSuccess: open })
}

export function useSignOut() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: endSession,
    onSuccess: () => {
      // Set the session first and keep its query: clear() would leave screens watching a
      // query that is no longer in the cache, so the guard never hears the session ended.
      queryClient.setQueryData(SESSION_KEY, null)
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] })
    },
  })
}
