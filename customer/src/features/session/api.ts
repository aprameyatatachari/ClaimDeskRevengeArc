import type { Policy } from '@claimdesk/shared/api-types'
import { ApiError, apiFetch } from '@claimdesk/shared/http'

export type Account = { user_id: string; email: string; full_name: string }
export type PolicySummary = { policy_no: string; make_model: string; reg_no: string }

/** The signed-in account, the policy it is looking at, and its other policies. */
export type Session = {
  account: Account
  policy: Policy
  policies: PolicySummary[]
  ncb_at_stake_inr: number
}

export type Registration = {
  fullName: string
  email: string
  password: string
  policyNo: string
  regNo: string
}

export const SESSION_KEY = ['session'] as const
export const MIN_PASSWORD_LENGTH = 10

/** The signed-in account, or null when nobody is signed in. */
export async function fetchSession(): Promise<Session | null> {
  try {
    return await apiFetch<Session>('/api/customer/session')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function startSession(email: string, password: string): Promise<Session> {
  return apiFetch('/api/customer/session', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  })
}

export function register(details: Registration): Promise<Session> {
  return apiFetch('/api/customer/register', {
    method: 'POST',
    body: JSON.stringify({
      full_name: details.fullName.trim(),
      email: details.email.trim(),
      password: details.password,
      policy_no: details.policyNo.trim(),
      reg_no: details.regNo.trim(),
    }),
  })
}

export function addPolicy(policyNo: string, regNo: string): Promise<Session> {
  return apiFetch('/api/customer/policies', {
    method: 'POST',
    body: JSON.stringify({ policy_no: policyNo.trim(), reg_no: regNo.trim() }),
  })
}

export function switchPolicy(policyNo: string): Promise<Session> {
  return apiFetch('/api/customer/session/policy', {
    method: 'PUT',
    body: JSON.stringify({ policy_no: policyNo }),
  })
}

export function endSession(): Promise<void> {
  return apiFetch('/api/customer/session', { method: 'DELETE' })
}
