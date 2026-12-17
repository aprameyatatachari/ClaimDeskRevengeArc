import { useState } from 'react'
import { formatInr } from '@claimdesk/shared/format'
import { Check, Minus } from 'lucide-react'

import { cn } from '@/shared/lib/utils'
import { StatusTag } from '@/shared/components/StatusTag'

import type { OpsClaim } from '../types'

/**
 * Why the engine routed the claim where it did: the matched rule, flags and every rule it
 * checked, as one chip per rule in the order the engine ran them (click one for what it found).
 * The rule that decided is filled amber and ticked; the ones it passed are outlined.
 */
export function DecisionCard({ claim }: { claim: OpsClaim }) {
  const [selected, setSelected] = useState<string | null>(null)
  const decision = claim.decision
  const selectedCheck = decision.rule_trace?.find((check) => check.rule === selected)
  // The fast-track rule's payout and garage are worth seeing side by side.
  const showsPayout = (check: { rule: string; matched: boolean }) =>
    check.rule === 'R7' &&
    check.matched &&
    decision.matched_rule === 'R7' &&
    decision.origin !== 'seed' &&
    Boolean(claim.garage) &&
    !claim.payout_pending
  return (
    <section aria-labelledby="decision-title" className="staff-panel">
      <div className="staff-panel-title flex flex-wrap items-center justify-between gap-2">
        <h2 id="decision-title">Engine decision</h2>
        <span className="text-graphite flex items-center gap-2 text-xs">
          routed to <StatusTag status={decision.status} />
          {decision.origin === 'seed' ? '(seed data)' : null}
        </span>
      </div>
      <div className="p-4">
        <p className="text-lg font-semibold">{decision.reason}</p>
        {decision.flags.length > 0 ? (
          <ul aria-label="Flags" className="mt-3 flex flex-wrap gap-1.5">
            {decision.flags.map((flag) => (
              <li key={flag} className="staff-chip">
                {flag}
              </li>
            ))}
          </ul>
        ) : null}
        {decision.rule_trace?.length ? (
          <div className="mt-4">
            <ol aria-label="Rule trace" className="relative flex flex-wrap gap-1.5">
              {decision.rule_trace.map((check) => (
                <li key={check.rule}>
                  <button
                    type="button"
                    aria-pressed={selected === check.rule}
                    aria-label={`${check.rule}, ${check.matched ? 'decided' : 'passed'}: ${check.reason}`}
                    title={check.reason}
                    onClick={() => setSelected(selected === check.rule ? null : check.rule)}
                    className={cn(
                      'trace-chip inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold',
                      check.matched ? 'trace-matched' : 'text-graphite',
                    )}
                  >
                    {check.matched ? (
                      <Check aria-hidden="true" className="size-3.5" />
                    ) : (
                      <Minus aria-hidden="true" className="size-3" />
                    )}
                    {check.rule}
                  </button>
                </li>
              ))}
            </ol>
            {selectedCheck ? (
              <div className="border-hairline bg-paper-2 mt-3 rounded-md border p-3 text-sm">
                <p>
                  <span className="font-semibold">{selectedCheck.rule}</span> ·{' '}
                  {selectedCheck.reason}
                </p>
                {showsPayout(selectedCheck) ? (
                  <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="bg-sky rounded-md p-2">
                      <dt>Estimated payout</dt>
                      <dd className="tabular font-semibold">
                        {formatInr(decision.estimated_payable_inr)}
                      </dd>
                    </div>
                    <div className="bg-sky rounded-md p-2">
                      <dt>Garage</dt>
                      <dd className="font-semibold">
                        {claim.garage?.name} · {claim.garage?.network ? 'Network' : 'Non-network'}
                      </dd>
                    </div>
                  </dl>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}
