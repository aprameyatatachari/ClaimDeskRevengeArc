import type { ReactNode } from 'react'

import { PageMessage } from '@/shared/components/PageMessage'
import { StaffContext, StaffSignInPage, useStaffSession } from '@/features/staff-session'

import { PageFallback } from './PageFallback'

/** Shows the ops desk only to signed-in staff; everyone else sees sign-in. */
export function WithStaff({ children }: { children: ReactNode }) {
  const session = useStaffSession()
  if (session.isPending) return <PageFallback />
  if (session.isError)
    return (
      <div className="mx-auto max-w-3xl px-6 py-12">
        <PageMessage
          title="ClaimDesk isn't responding"
          detail={session.error.message}
          actionLabel="Try again"
          onAction={() => void session.refetch()}
        />
      </div>
    )
  if (!session.data) return <StaffSignInPage />
  return <StaffContext value={session.data}>{children}</StaffContext>
}
