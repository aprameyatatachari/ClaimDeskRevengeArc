import { useViewArrival } from '@claimdesk/shared/motion'
import { NavLink, Outlet, useLocation } from 'react-router'

import { Wordmark } from '@/shared/components/Wordmark'
import { cn } from '@/shared/lib/utils'
import { Toaster } from '@/shared/ui/sonner'
import { DemoControls } from '@/features/demo/components/DemoControls'
import { StaffMenu, useHasRole } from '@/features/staff-session'

const NAV = [
  { to: '/', label: 'Queue', end: true },
  { to: '/analytics', label: 'Analytics', end: false },
  { to: '/outbox', label: 'Outbox', end: false },
]

export function AppShell() {
  const arrival = useViewArrival<HTMLElement>(useLocation().pathname)
  const isAdmin = useHasRole('admin')
  const nav = isAdmin ? [...NAV, { to: '/admin', label: 'Admin', end: false }] : NAV
  return (
    <div className="review-console min-h-dvh">
      <a
        href="#main"
        className="focus:bg-marker sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:p-2"
      >
        Skip to content
      </a>
      <header className="review-mast sticky top-0 z-20">
        <div className="review-nav">
          <span className="flex items-center gap-2">
            <Wordmark className="text-lg" />
            <span className="text-graphite text-sm font-bold">Ops desk</span>
          </span>
          <nav aria-label="Main" className="flex h-full">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center border-b-4 px-3 pt-1 text-sm font-bold',
                    isActive ? 'border-ink' : 'text-graphite hover:text-ink border-transparent',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-6">
            <DemoControls />
            <StaffMenu />
          </div>
        </div>
      </header>
      <main ref={arrival} id="main">
        <Outlet />
      </main>
      <Toaster position="bottom-right" />
    </div>
  )
}
