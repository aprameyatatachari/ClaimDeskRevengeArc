import { LensMark } from '@claimdesk/shared/desk/LensMark'

import { Wordmark } from '@/shared/components/Wordmark'

import { StaffSignInForm } from './StaffSignInForm'

const ROLE_DUTIES = [
  {
    role: 'Ops',
    duty: 'Works the queue: requests documents, messages customers and escalates with a tag.',
  },
  {
    role: 'Senior ops',
    duty: 'Everything ops does, plus approving, rejecting, payout amounts and estimate lines.',
  },
  {
    role: 'Admin',
    duty: 'Everything senior ops does, plus policies, garages and customer accounts.',
  },
]

/** The staff desk's front door: the sign-in form, and what each role can do. */
export function StaffSignInPage() {
  return (
    <div className="staff-signin">
      <header className="staff-signin-mast">
        <Wordmark />
        <span className="staff-rail-desk">Staff desk</span>
      </header>
      <main id="main" className="staff-signin-main">
        <section aria-labelledby="staff-signin-title" className="staff-signin-card">
          <span className="auth-lens" aria-hidden="true">
            <LensMark />
          </span>
          <h1 id="staff-signin-title" className="staff-signin-title">
            Claims review desk
          </h1>
          <p className="text-graphite mt-2 mb-6 text-sm">
            For ClaimDesk staff. What you can do on a claim depends on your role.
          </p>
          <StaffSignInForm />
        </section>
        <section aria-labelledby="roles-title" className="staff-roles">
          <h2 id="roles-title" className="staff-section-label">
            Roles
          </h2>
          <dl>
            {ROLE_DUTIES.map((item) => (
              <div key={item.role}>
                <dt>{item.role}</dt>
                <dd>{item.duty}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  )
}
