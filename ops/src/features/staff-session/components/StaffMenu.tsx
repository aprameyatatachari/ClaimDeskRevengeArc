import { LoaderCircle, LogOut } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'

import { ROLE_LABELS } from '../roles'
import { useStaff, useStaffSignOut } from '../use-staff-session'

/** Who is signed in and their role, which decides what they can do, and the way out. */
export function StaffMenu() {
  const staff = useStaff()
  const signOut = useStaffSignOut()

  return (
    <div className="staff-menu">
      <p className="staff-who">
        <span className="staff-name">{staff.full_name}</span>
        <span className="staff-role" data-role={staff.role}>
          {ROLE_LABELS[staff.role]}
        </span>
      </p>
      <Button
        size="sm"
        variant="ghost"
        onClick={() =>
          signOut.mutate(undefined, { onError: (error) => toast.error(error.message) })
        }
        disabled={signOut.isPending}
      >
        {signOut.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <LogOut aria-hidden="true" />
        )}
        Sign out
      </Button>
    </div>
  )
}
