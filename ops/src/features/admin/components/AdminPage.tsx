import { NavLink, Outlet } from 'react-router'

const SECTIONS = [
  { to: '/admin/policies', label: 'Policies' },
  { to: '/admin/garages', label: 'Garages' },
  { to: '/admin/customers', label: 'Customers' },
]

/** The admin console: policies, partner garages and customer accounts. Admins only. */
export function AdminPage() {
  return (
    <div className="staff-page">
      <h1 className="staff-title">Admin</h1>
      <p className="text-graphite mt-1 text-sm">
        Issue and edit policies, manage the garages customers can choose, and look after customer
        accounts.
      </p>
      <nav aria-label="Admin sections" className="staff-tabs mt-4">
        {SECTIONS.map((section) => (
          <NavLink key={section.to} to={section.to} className="staff-tab">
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
