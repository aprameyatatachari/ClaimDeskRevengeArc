import { ApiError, apiFetch } from '@claimdesk/shared/http'

export type StaffRole = 'ops' | 'senior_ops' | 'admin'

export type Staff = {
  user_id: string
  email: string
  full_name: string
  role: StaffRole
}

export const STAFF_SESSION_KEY = ['staff-session'] as const

/** The signed-in staff member, or null when nobody is signed in. */
export async function fetchStaffSession(): Promise<Staff | null> {
  try {
    return await apiFetch<Staff>('/api/staff/session')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function startStaffSession(email: string, password: string): Promise<Staff> {
  return apiFetch('/api/staff/session', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password }),
  })
}

export function endStaffSession(): Promise<void> {
  return apiFetch('/api/staff/session', { method: 'DELETE' })
}
