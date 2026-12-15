import type { ReactNode } from 'react'
import { Navigate } from 'react-router'

import { useHasRole } from '@/features/staff-session'

/** Sends anyone below admin back to the queue. The API refuses them anyway. */
export function AdminOnly({ children }: { children: ReactNode }) {
  return useHasRole('admin') ? children : <Navigate to="/" replace />
}
