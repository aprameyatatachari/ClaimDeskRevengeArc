import type { Session } from '../api'
import { AddPolicyForm } from './AddPolicyForm'

/** The account: who is signed in, the vehicles on it, and adding another. */
export function AccountPage({ session }: { session: Session }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-8 md:grid-cols-2 md:gap-16 md:py-12">
      <section aria-labelledby="account-title">
        <h1 id="account-title" className="text-headline leading-none font-black tracking-[-0.04em]">
          Your account
        </h1>
        <p className="text-graphite mt-3">
          {session.account.full_name} · {session.account.email}
        </p>
        <h2 className="mt-8 text-xl font-black tracking-tight">Vehicles on this account</h2>
        <ul className="divide-ink border-ink mt-3 divide-y-2 border-y-2">
          {session.policies.map((policy) => (
            <li key={policy.policy_no} className="flex items-baseline justify-between gap-4 py-3">
              <span>
                <span className="block font-bold">{policy.make_model}</span>
                <span className="text-graphite text-sm">
                  {policy.reg_no} · Policy {policy.policy_no}
                </span>
              </span>
              {policy.policy_no === session.policy.policy_no ? (
                <span className="bg-sky px-2 text-xs font-bold">Showing now</span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section
        aria-labelledby="add-policy-title"
        className="border-ink self-start border-2 p-5 md:p-8"
      >
        <h2 id="add-policy-title" className="text-2xl font-black tracking-[-0.03em]">
          Add another vehicle
        </h2>
        <p className="text-graphite mt-1 mb-6 text-sm">A policy can be on one account only.</p>
        <AddPolicyForm />
      </section>
    </div>
  )
}
