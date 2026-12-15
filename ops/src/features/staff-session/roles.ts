import type { StaffRole } from './api'

// Each role can do everything the roles below it can, as on the server.
const ROLE_RANK: Record<StaffRole, number> = { ops: 1, senior_ops: 2, admin: 3 }

export const ROLE_LABELS: Record<StaffRole, string> = {
  ops: 'Ops',
  senior_ops: 'Senior ops',
  admin: 'Admin',
}

/** True when `role` is at or above `minimum` on the ops < senior ops < admin ladder. */
export function hasRoleAtLeast(role: StaffRole, minimum: StaffRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minimum]
}
