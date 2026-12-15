import { NavLink, Outlet } from 'react-router'

import { cn } from '@/shared/lib/utils'

const SECTIONS = [
  { to: '/admin/policies', label: 'Policies' },
  { to: '/admin/garages', label: 'Garages' },
  { to: '/admin/customers', label: 'Customers' },
]

/** The admin console: policies, partner garages and customer accounts. Admins only. */
export function AdminPage() {
  return (
    <div className="px-6 py-6">
      <h1 className="text-2xl font-black tracking-tight">Admin</h1>
      <p className="text-graphite mt-1 text-sm">
        Issue and edit policies, manage the garages customers can choose, and look after customer
        accounts.
      </p>
      <nav aria-label="Admin sections" className="border-ink mt-4 flex border-b-2">
        {SECTIONS.map((section) => (
          <NavLink
            key={section.to}
            to={section.to}
            className={({ isActive }) =>
              cn(
                '-mb-0.5 border-b-4 px-3 py-2 text-sm font-bold',
                isActive ? 'border-ink' : 'text-graphite hover:text-ink border-transparent',
              )
            }
          >
            {section.label}
          </NavLink>
        ))}
      </nav>
      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  )
}
