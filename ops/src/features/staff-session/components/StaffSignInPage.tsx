import nightDrive from '@claimdesk/shared/art/night-drive.jpg'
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

/** The ops desk's front door: who it is for, the sign-in form, and what each role can do. */
export function StaffSignInPage() {
  return (
    <div className="min-h-dvh">
      <header className="review-mast">
        <div className="flex h-14 items-center gap-2 px-6">
          <Wordmark className="text-lg" />
          <span className="text-graphite text-sm font-bold">Ops desk</span>
        </div>
      </header>
      <main
        id="main"
        className="mx-auto grid max-w-5xl gap-10 px-6 py-12 md:grid-cols-[1.2fr_1fr] md:gap-16 md:py-20"
      >
        <section aria-labelledby="staff-hero">
          <div className="bg-ink text-paper p-5 md:p-7">
            <h1
              id="staff-hero"
              className="text-headline md:text-display leading-[0.95] font-black tracking-[-0.04em]"
            >
              Claims review desk.
            </h1>
            <img src={nightDrive} alt="" className="mt-4 h-56 w-full rounded-xl object-cover" />
          </div>
          <p className="text-graphite mt-5 max-w-[48ch] text-lg leading-relaxed">
            The ops desk is for ClaimDesk staff. What you can do on a claim depends on your role.
          </p>
          <dl className="divide-ink border-ink mt-8 divide-y-2 border-y-2">
            {ROLE_DUTIES.map((item) => (
              <div key={item.role} className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr] sm:gap-4">
                <dt className="font-bold">{item.role}</dt>
                <dd className="text-graphite text-sm">{item.duty}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section
          aria-labelledby="staff-signin-title"
          className="receipt-sheet self-start p-6 md:p-8"
        >
          <h2 id="staff-signin-title" className="mb-6 text-2xl font-black tracking-[-0.03em]">
            Staff sign-in
          </h2>
          <StaffSignInForm />
        </section>
      </main>
    </div>
  )
}
