import { hasRoleAtLeast } from './roles'

describe('hasRoleAtLeast', () => {
  it('lets each role do what the roles below it can', () => {
    expect(hasRoleAtLeast('admin', 'senior_ops')).toBe(true)
    expect(hasRoleAtLeast('senior_ops', 'senior_ops')).toBe(true)
    expect(hasRoleAtLeast('senior_ops', 'ops')).toBe(true)
  })

  it('keeps lower roles out', () => {
    expect(hasRoleAtLeast('ops', 'senior_ops')).toBe(false)
    expect(hasRoleAtLeast('senior_ops', 'admin')).toBe(false)
  })
})
