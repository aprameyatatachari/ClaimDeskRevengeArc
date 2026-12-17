import { useViewArrival } from '@claimdesk/shared/motion'
import { Link, Outlet, useLocation } from 'react-router'
import { LogOut } from 'lucide-react'

import { Wordmark } from '@/shared/components/Wordmark'
import { Button } from '@/shared/ui/button'
import { Toaster } from '@/shared/ui/sonner'

import { PolicySwitcher } from '@/features/session/components/PolicySwitcher'
import { useSession, useSignOut } from '@/features/session/use-session'

export function AppShell() {
  const session = useSession()
  const signOut = useSignOut()
  const account = session.data
  const { pathname } = useLocation()
  const arrival = useViewArrival<HTMLElement>(pathname)
  const onSignIn = pathname === '/sign-in'
  const entry = !account && (onSignIn || pathname === '/')

  return (
    <div className={account ? 'customer-desk flex min-h-dvh flex-col' : 'flex min-h-dvh flex-col'}>
      <a
        href="#main"
        className="focus:bg-marker sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:p-2"
      >
        Skip to content
      </a>
      <header className={entry ? 'entry-mast' : 'desk-mast'}>
        <div className="mast-inner">
          <Link to="/" className="focus-visible:outline-3">
            <Wordmark />
          </Link>
          {entry ? <span className="mast-context">Motor claims</span> : null}
          {account ? (
            <nav aria-label="Customer navigation">
              <Link to="/">My claims</Link>
              <Link to="/claims/new">File a claim</Link>
              <Link to="/account">Account</Link>
            </nav>
          ) : null}
          {account ? (
            <div className="flex items-center gap-3">
              <Link
                to="/account"
                className="max-w-32 truncate text-sm font-bold underline-offset-4 hover:underline"
              >
                {account.account.full_name}
              </Link>
              <PolicySwitcher session={account} />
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
          ) : session.isSuccess && !onSignIn ? (
            <Button asChild variant="outline" size="sm" className="entry-signin">
              <Link to="/sign-in">Sign in</Link>
            </Button>
          ) : null}
        </div>
      </header>
      <main ref={arrival} id="main" className="flex-1">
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
