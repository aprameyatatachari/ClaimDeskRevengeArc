import { LoaderCircle, LogOut } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'

import { ROLE_LABELS } from '../roles'
import { useStaff, useStaffSignOut } from '../use-staff-session'

/** Who is signed in, their role, and the way out. */
export function StaffMenu() {
  const staff = useStaff()
  const signOut = useStaffSignOut()

  return (
    <div className="flex items-center gap-3">
      <p className="text-right text-sm leading-tight">
        <span className="block font-bold">{staff.full_name}</span>
        <span className="text-graphite block text-xs">{ROLE_LABELS[staff.role]}</span>
      </p>
      <Button
        size="sm"
        variant="outline"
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
