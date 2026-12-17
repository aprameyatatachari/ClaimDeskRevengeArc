import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'

import type { Session } from '../api'
import { AddPolicyForm } from './AddPolicyForm'

/** The account: who is signed in, the vehicles on it, and adding another. */
export function AccountPage({ session }: { session: Session }) {
  return (
    <div className="desk-page account-page">
      <section aria-labelledby="account-title">
        <h1 id="account-title" className="account-title">
          Your account
        </h1>
        <p className="text-graphite mt-2">
          {session.account.full_name} · {session.account.email}
        </p>
        <h2 className="desk-h3 mt-10">Vehicles on this account</h2>
        <ul className="account-vehicles">
          {session.policies.map((policy) => (
            <li key={policy.policy_no}>
              <span className="min-w-0">
                <span className="block font-semibold">{policy.make_model}</span>
                <span className="text-graphite text-sm">Policy {policy.policy_no}</span>
              </span>
              <span className="flex items-center gap-3">
                <RegistrationPlate number={policy.reg_no} />
                {policy.policy_no === session.policy.policy_no ? (
                  <span className="account-current">Showing now</span>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="add-policy-title" className="task-panel self-start">
        <h2 id="add-policy-title" className="task-title">
          Add another vehicle
        </h2>
        <p className="text-graphite mt-1 mb-6 text-sm">A policy can be on one account only.</p>
        <AddPolicyForm />
      </section>
    </div>
  )
}
