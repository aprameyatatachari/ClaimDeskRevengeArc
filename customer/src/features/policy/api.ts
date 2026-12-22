import { apiFetch } from '@claimdesk/shared/http'

/** The signed-in policy's standing today (GET /api/customer/policy-health). */
export type PolicyHealth = {
  idv_inr: number
  idv_used_inr: number
  idv_left_inr: number
  approved_claims_this_year: number
  ncb_percent: number
  ncb_value_inr: number
  zero_dep_addon: boolean
  zero_dep_claims_left: number
  zero_dep_claim_limit: number
  start_date: string
  end_date: string
  days_to_renewal: number
  is_active: boolean
}

export const policyHealthKey = (policyNo: string) => ['policy-health', policyNo] as const

export function fetchPolicyHealth(): Promise<PolicyHealth> {
  return apiFetch('/api/customer/policy-health')
}
