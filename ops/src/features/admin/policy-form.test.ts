import { EMPTY_POLICY_FORM, policyProblems, toPolicyInput, type PolicyForm } from './policy-form'

const makeForm = (overrides: Partial<PolicyForm> = {}): PolicyForm => ({
  holderFirstName: ' Asha ',
  city: 'Pune',
  makeModel: 'Tata Nexon',
  regNo: 'mh-12-ab-1234',
  firstRegistrationDate: '2024-03-01',
  idvInr: '650000',
  startDate: '2026-04-01',
  endDate: '2027-03-31',
  zeroDepAddon: true,
  ncbPercent: '20',
  baseOdPremiumInr: '12000',
  ...overrides,
})

describe('policyProblems', () => {
  it('accepts a complete policy', () => {
    expect(policyProblems(makeForm())).toEqual([])
  })

  it('lists every missing field on an empty form', () => {
    expect(policyProblems(EMPTY_POLICY_FORM)).toHaveLength(8)
  })

  it('rejects an end date on or before the start date', () => {
    expect(policyProblems(makeForm({ endDate: '2026-04-01' }))).toEqual([
      'The policy must end after it starts.',
    ])
  })

  it('rejects a vehicle registered after the policy starts', () => {
    expect(policyProblems(makeForm({ firstRegistrationDate: '2026-05-01' }))).toEqual([
      'The vehicle must be registered before the policy starts.',
    ])
  })

  it.each(['0', '12.5', '-4', 'abc'])('rejects an IDV of %s', (idvInr) => {
    expect(policyProblems(makeForm({ idvInr }))).toEqual(['IDV must be a whole number of rupees.'])
  })
})

describe('toPolicyInput', () => {
  it('trims text, upper-cases the registration and turns numbers into numbers', () => {
    expect(toPolicyInput(makeForm())).toEqual({
      holder_first_name: 'Asha',
      city: 'Pune',
      make_model: 'Tata Nexon',
      reg_no: 'MH-12-AB-1234',
      first_registration_date: '2024-03-01',
      idv_inr: 650000,
      start_date: '2026-04-01',
      end_date: '2027-03-31',
      zero_dep_addon: true,
      ncb_percent: 20,
      base_od_premium_inr: 12000,
    })
  })
})
