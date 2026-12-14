import type { Policy } from '@claimdesk/shared/api-types'
import { ApiError, apiFetch } from '@claimdesk/shared/http'

export type Session = { policy: Policy; ncb_at_stake_inr: number }

export const SESSION_KEY = ['session'] as const

/** The signed-in policy, or null when nobody is signed in. */
export async function fetchSession(): Promise<Session | null> {
  try {
    return await apiFetch<Session>('/api/customer/session')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function startSession(policyNo: string, regNo: string): Promise<Session> {
  return apiFetch('/api/customer/session', {
    method: 'POST',
    body: JSON.stringify({ policy_no: policyNo.trim(), reg_no: regNo.trim() }),
  })
}

export function endSession(): Promise<void> {
  return apiFetch('/api/customer/session', { method: 'DELETE' })
}
