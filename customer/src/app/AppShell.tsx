import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { LogOut } from 'lucide-react'

import { Wordmark } from '@/shared/components/Wordmark'
import { Button } from '@/shared/ui/button'
import { Toaster } from '@/shared/ui/sonner'

import { useSession, useSignOut } from '@/features/session/use-session'

const CUSTOMER_NAV = [
  { to: '/', label: 'My claims', end: true },
  { to: '/claims/new', label: 'File a claim', end: false },
  { to: '/account', label: 'Account', end: false },
]

export function AppShell() {
  const session = useSession()
  const signOut = useSignOut()
  const account = session.data
  const { pathname } = useLocation()
  const isLanding = !account && session.isSuccess && pathname === '/'

  return (
    <div className="app-frame" data-surface={isLanding ? 'landing' : 'desk'}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="mast" data-tone={isLanding ? 'dark' : 'light'}>
        <div className="mast-inner">
          <Link to="/" className="mast-home">
            <Wordmark />
          </Link>
          {account ? (
            <>
              <nav aria-label="Customer navigation" className="mast-nav">
                {CUSTOMER_NAV.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end}>
                    {item.label}
                  </NavLink>
                ))}
              </nav>
              <div className="mast-account">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => signOut.mutate()}
                  disabled={signOut.isPending}
                >
                  <LogOut aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            </>
          ) : session.isSuccess ? (
            <nav aria-label="ClaimDesk" className="mast-nav mast-public">
              {isLanding ? (
                <>
                  <a href="#estimate">Try an estimate</a>
                  <a href="#handoff">Whose move</a>
                  <a href="#help">After an accident</a>
                </>
              ) : null}
              {pathname === '/sign-in' ? null : (
                <Link to="/sign-in" className="mast-signin">
                  Sign in
                </Link>
              )}
            </nav>
          ) : null}
        </div>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="site-foot">
        <p>
          ClaimDesk for SureDrive motor own-damage policies. All policies, garages and claims here
          are synthetic demo data.
        </p>
      </footer>
      <Toaster position="bottom-center" />
    </div>
  )
}
