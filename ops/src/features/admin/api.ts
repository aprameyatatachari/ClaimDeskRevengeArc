import type { Policy } from '@claimdesk/shared/api-types'
import { apiFetch } from '@claimdesk/shared/http'

/** A policy as the admin sees it: its terms, claim count and the account holding it. */
export type AdminPolicy = Policy & {
  claims: number
  account: { user_id: string; email: string } | null
}

/** The fields an admin sets on a policy. The number is assigned by the server. */
export type PolicyInput = {
  holder_first_name: string
  city: string
  make_model: string
  reg_no: string
  first_registration_date: string
  idv_inr: number
  start_date: string
  end_date: string
  zero_dep_addon: boolean
  ncb_percent: number
  base_od_premium_inr: number
}

export type AdminGarage = {
  garage_id: string
  name: string
  city: string
  network: boolean
  active: boolean
  claims: number
}

export type GarageInput = { name: string; city: string; network: boolean }

export type AdminCustomer = {
  user_id: string
  email: string
  full_name: string
  is_active: boolean
  is_locked: boolean
  created_at: string
  policy_nos: string[]
}

export type NewCustomer = {
  full_name: string
  email: string
  password: string
  policy_nos: string[]
}

export type CustomerChanges = Partial<{
  full_name: string
  email: string
  is_active: boolean
  password: string
}>

export const adminKeys = {
  all: ['admin'] as const,
  policies: ['admin', 'policies'] as const,
  garages: ['admin', 'garages'] as const,
  customers: ['admin', 'customers'] as const,
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
})
const id = encodeURIComponent

export const fetchPolicies = (): Promise<AdminPolicy[]> => apiFetch('/api/admin/policies')

export const createPolicy = (input: PolicyInput): Promise<AdminPolicy> =>
  apiFetch('/api/admin/policies', json('POST', input))

export const updatePolicy = (policyNo: string, input: PolicyInput): Promise<AdminPolicy> =>
  apiFetch(`/api/admin/policies/${id(policyNo)}`, json('PUT', input))

export const deletePolicy = (policyNo: string): Promise<void> =>
  apiFetch(`/api/admin/policies/${id(policyNo)}`, json('DELETE'))

export const fetchGarages = (): Promise<AdminGarage[]> => apiFetch('/api/admin/garages')

export const createGarage = (input: GarageInput): Promise<AdminGarage> =>
  apiFetch('/api/admin/garages', json('POST', input))

export const updateGarage = (
  garageId: string,
  input: GarageInput & { active: boolean },
): Promise<AdminGarage> => apiFetch(`/api/admin/garages/${id(garageId)}`, json('PUT', input))

/** Remove a garage from new claims. The server deletes it if no claim ever used it. */
export const removeGarage = (garageId: string): Promise<{ garage_id: string; deleted: boolean }> =>
  apiFetch(`/api/admin/garages/${id(garageId)}`, json('DELETE'))

export const fetchCustomers = (): Promise<AdminCustomer[]> => apiFetch('/api/admin/customers')

export const createCustomer = (input: NewCustomer): Promise<AdminCustomer> =>
  apiFetch('/api/admin/customers', json('POST', input))

export const updateCustomer = (userId: string, changes: CustomerChanges): Promise<AdminCustomer> =>
  apiFetch(`/api/admin/customers/${id(userId)}`, json('PATCH', changes))

export const deleteCustomer = (userId: string): Promise<void> =>
  apiFetch(`/api/admin/customers/${id(userId)}`, json('DELETE'))

export const linkPolicy = (userId: string, policyNo: string): Promise<AdminCustomer> =>
  apiFetch(`/api/admin/customers/${id(userId)}/policies`, json('POST', { policy_no: policyNo }))

export const unlinkPolicy = (userId: string, policyNo: string): Promise<AdminCustomer> =>
  apiFetch(`/api/admin/customers/${id(userId)}/policies/${id(policyNo)}`, json('DELETE'))
