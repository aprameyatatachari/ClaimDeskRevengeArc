import { Link, Outlet } from 'react-router'
import { LogOut } from 'lucide-react'

import { Wordmark } from '@/shared/components/Wordmark'
import { Button } from '@/shared/ui/button'
import { Toaster } from '@/shared/ui/sonner'

import { useSession, useSignOut } from '@/features/session/use-session'

export function AppShell() {
  const session = useSession()
  const signOut = useSignOut()
  const policy = session.data?.policy

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="focus:bg-marker sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:p-2"
      >
        Skip to content
      </a>
      <header className="border-ink border-b-2">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link to="/" className="focus-visible:outline-3">
            <Wordmark />
          </Link>
          {policy ? (
            <div className="flex items-center gap-3">
              <span className="hidden text-sm sm:inline">
                <span className="font-bold">{policy.holder_first_name}</span>
                <span className="text-muted-foreground"> · {policy.vehicle.reg_no}</span>
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => signOut.mutate()}
                disabled={signOut.isPending}
              >
                <LogOut aria-hidden="true" />
                Sign out
              </Button>
            </div>
          ) : null}
        </div>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="border-ink border-t-2">
        <p className="text-muted-foreground mx-auto max-w-6xl px-4 py-4 text-xs">
          ClaimDesk for SureDrive motor own-damage policies. All policies, garages and claims here
          are synthetic demo data.
        </p>
      </footer>
      <Toaster position="bottom-center" />
    </div>
  )
}
