import { newCustomerProblems, parsePolicyNumbers } from './customer-form'

describe('parsePolicyNumbers', () => {
  it('splits on commas and spaces, upper-cases and drops repeats', () => {
    expect(parsePolicyNumbers(' mp-1001, MP-1002  mp-1001,, ')).toEqual(['MP-1001', 'MP-1002'])
  })

  it('returns nothing for blank text', () => {
    expect(parsePolicyNumbers('  , ')).toEqual([])
  })
})

describe('newCustomerProblems', () => {
  const form = {
    fullName: 'Asha Rao',
    email: 'asha@example.test',
    password: 'long-enough-1',
    policies: 'MP-1001',
  }

  it('accepts a complete account', () => {
    expect(newCustomerProblems(form)).toEqual([])
  })

  it('needs a valid email, a long password and a policy', () => {
    expect(
      newCustomerProblems({ ...form, email: 'asha@', password: 'short', policies: ' ' }),
    ).toEqual([
      'Enter a valid email address.',
      'The starting password needs at least 10 characters.',
      'Add at least one policy number.',
    ])
  })
})
