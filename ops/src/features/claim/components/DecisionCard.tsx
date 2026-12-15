import { useState } from 'react'
import { formatInr } from '@claimdesk/shared/format'
import { Check, Minus } from 'lucide-react'

import { cn } from '@/shared/lib/utils'
import { StatusTag } from '@/shared/components/StatusTag'

import type { OpsClaim } from '../types'

/** Why the engine routed the claim where it did: the matched rule, flags and every rule it checked. */
export function DecisionCard({ claim }: { claim: OpsClaim }) {
  const [selected, setSelected] = useState<string | null>(null)
  const decision = claim.decision
  return (
    <section aria-labelledby="decision-title" className="border-ink border-2">
      <div className="border-ink bg-paper-2 flex flex-wrap items-center justify-between gap-2 border-b-2 px-4 py-2">
        <h2 id="decision-title" className="text-sm font-black">
          Engine decision
        </h2>
        <span className="text-graphite flex items-center gap-2 text-xs">
          routed to <StatusTag status={decision.status} />
          {decision.origin === 'seed' ? '(seed data)' : null}
        </span>
      </div>
      <div className="p-4">
        <p className="text-lg font-bold">{decision.reason}</p>
        {decision.flags.length > 0 ? (
          <ul aria-label="Flags" className="mt-3 flex flex-wrap gap-1.5">
            {decision.flags.map((flag) => (
              <li key={flag} className="border-ink border-2 px-1.5 text-xs font-bold">
                {flag}
              </li>
            ))}
          </ul>
        ) : null}
        {decision.rule_trace?.length ? (
          <ol
            aria-label="Rule trace"
            className="divide-hairline border-hairline mt-4 divide-y border-t text-sm"
          >
            {decision.rule_trace.map((check) => (
              <li
                key={check.rule}
                className={cn(
                  'grid grid-cols-[2.5rem_1.25rem_1fr] items-start gap-2 py-1.5',
                  check.matched && 'bg-marker font-semibold',
                )}
              >
                <button
                  type="button"
                  aria-pressed={selected === check.rule}
                  onClick={() => setSelected(selected === check.rule ? null : check.rule)}
                  className="aria-pressed:bg-sky pl-1 text-left font-bold underline"
                >
                  {check.rule}
                </button>
                {check.matched ? (
                  <Check aria-label="matched" className="mt-0.5 size-4" />
                ) : (
                  <Minus aria-label="not matched" className="text-graphite mt-0.5 size-4" />
                )}
                <span>{check.reason}</span>
                {selected === check.rule && (
                  <div className="rule-evidence border-ink col-span-full ml-2 border-l py-2 pl-3 font-normal">
                    {check.rule === 'R7' &&
                    check.matched &&
                    decision.matched_rule === 'R7' &&
                    decision.origin !== 'seed' &&
                    claim.garage &&
                    !claim.payout_pending ? (
                      <dl className="grid gap-2 sm:grid-cols-2">
                        <div className="bg-sky p-2">
                          <dt>Estimated payout</dt>
                          <dd className="tabular font-bold">
                            {formatInr(decision.estimated_payable_inr)}
                          </dd>
                        </div>
                        <div className="bg-sky p-2">
                          <dt>Garage</dt>
                          <dd className="font-bold">
                            {claim.garage.name} · {claim.garage.network ? 'Network' : 'Non-network'}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p>
                        {check.matched ? 'Matched' : 'Did not match'} · {check.rule}
                      </p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </section>
  )
}
