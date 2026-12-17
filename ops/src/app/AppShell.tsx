import { NavLink, Outlet } from 'react-router'

import { Wordmark } from '@/shared/components/Wordmark'
import { Toaster } from '@/shared/ui/sonner'
import { DemoControls } from '@/features/demo/components/DemoControls'
import { StaffMenu, useHasRole } from '@/features/staff-session'

const NAV = [
  { to: '/', label: 'Queue', end: true },
  { to: '/analytics', label: 'Analytics', end: false },
  { to: '/outbox', label: 'Outbox', end: false },
]

/** The staff desk frame: a compact midnight rail with who is signed in, then the work. */
export function AppShell() {
  const isAdmin = useHasRole('admin')
  const nav = isAdmin ? [...NAV, { to: '/admin', label: 'Admin', end: false }] : NAV
  return (
    <div className="staff-frame">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="staff-rail">
        <div className="staff-rail-brand">
          <Wordmark />
          <span className="staff-rail-desk">Staff desk</span>
        </div>
        <nav aria-label="Main" className="staff-nav">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="staff-rail-foot">
          <StaffMenu />
          <DemoControls />
        </div>
      </header>
      <main id="main" className="staff-main">
        <Outlet />
      </main>
      <Toaster position="bottom-right" />
    </div>
  )
}
