import type { Policy } from '@claimdesk/shared/api-types'

import type { PolicyInput } from './api'

/** The no-claim bonus steps in the SureDrive policy, in percent. */
export const NCB_STEPS = [0, 20, 25, 35, 45, 50] as const

/** What the policy form holds: text as typed, so half-typed numbers don't jump around. */
export type PolicyForm = {
  holderFirstName: string
  city: string
  makeModel: string
  regNo: string
  firstRegistrationDate: string
  idvInr: string
  startDate: string
  endDate: string
  zeroDepAddon: boolean
  ncbPercent: string
  baseOdPremiumInr: string
}

export const EMPTY_POLICY_FORM: PolicyForm = {
  holderFirstName: '',
  city: '',
  makeModel: '',
  regNo: '',
  firstRegistrationDate: '',
  idvInr: '',
  startDate: '',
  endDate: '',
  zeroDepAddon: false,
  ncbPercent: '0',
  baseOdPremiumInr: '',
}

export function formFromPolicy(policy: Policy): PolicyForm {
  return {
    holderFirstName: policy.holder_first_name,
    city: policy.city,
    makeModel: policy.vehicle.make_model,
    regNo: policy.vehicle.reg_no,
    firstRegistrationDate: policy.vehicle.first_registration_date,
    idvInr: String(policy.idv_inr),
    startDate: policy.start_date,
    endDate: policy.end_date,
    zeroDepAddon: policy.zero_dep_addon,
    ncbPercent: String(policy.ncb_percent),
    baseOdPremiumInr: String(policy.base_od_premium_inr),
  }
}

const isWholeRupees = (value: string) => /^\d+$/.test(value) && Number(value) > 0

/** Everything wrong with the form, in the order the fields appear. Empty when it can be saved. */
export function policyProblems(form: PolicyForm): string[] {
  const problems: string[] = []
  if (!form.holderFirstName.trim()) problems.push('Enter the holder’s first name.')
  if (!form.city.trim()) problems.push('Enter the city.')
  if (!form.makeModel.trim()) problems.push('Enter the make and model.')
  if (form.regNo.trim().length < 4) problems.push('Enter the registration number.')
  if (!form.firstRegistrationDate) problems.push('Enter the first registration date.')
  if (!isWholeRupees(form.idvInr)) problems.push('IDV must be a whole number of rupees.')
  if (!form.startDate || !form.endDate) problems.push('Enter the start and end dates.')
  else if (form.endDate <= form.startDate) problems.push('The policy must end after it starts.')
  if (form.firstRegistrationDate && form.startDate && form.firstRegistrationDate > form.startDate)
    problems.push('The vehicle must be registered before the policy starts.')
  if (!isWholeRupees(form.baseOdPremiumInr))
    problems.push('Premium must be a whole number of rupees.')
  return problems
}

/** The request body for a form that has no problems. */
export function toPolicyInput(form: PolicyForm): PolicyInput {
  return {
    holder_first_name: form.holderFirstName.trim(),
    city: form.city.trim(),
    make_model: form.makeModel.trim(),
    reg_no: form.regNo.trim().toUpperCase(),
    first_registration_date: form.firstRegistrationDate,
    idv_inr: Number(form.idvInr),
    start_date: form.startDate,
    end_date: form.endDate,
    zero_dep_addon: form.zeroDepAddon,
    ncb_percent: Number(form.ncbPercent),
    base_od_premium_inr: Number(form.baseOdPremiumInr),
  }
}
