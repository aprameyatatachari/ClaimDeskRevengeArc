import { createContext } from 'react'

import type { Staff } from './api'

/**
 * The signed-in staff member, as the sign-in guard last rendered them.
 *
 * Screens read staff from here rather than from the session query, so they never see the
 * session end before the guard has taken them off screen.
 */
export const StaffContext = createContext<Staff | null>(null)
