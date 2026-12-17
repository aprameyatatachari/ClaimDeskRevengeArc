import { useRef, useState } from 'react'
import { formatInr } from '@claimdesk/shared/format'
import { Check, Minus } from 'lucide-react'
import { gsap, MOTION_OK, useGSAP } from '@claimdesk/shared/motion'

import { cn } from '@/shared/lib/utils'
import { StatusTag } from '@/shared/components/StatusTag'

import type { OpsClaim } from '../types'

/**
 * Why the engine routed the claim where it did: the matched rule, flags and every rule it
 * checked, as one chip per rule (click one for what it found). On arrival the chips replay the
 * engine's run: each rule is checked in turn, a line runs to the rule that decided, which lights
 * up, and the routing chip answers.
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
  const root = useTracePlayback(`${claim.claim_id}:${decision.matched_rule}:${decision.status}`)
  return (
    <section ref={root} aria-labelledby="decision-title" className="border-ink border-2">
      <div className="border-ink bg-paper-2 flex flex-wrap items-center justify-between gap-2 border-b-2 px-4 py-2">
        <h2 id="decision-title" className="text-sm font-black">
          Engine decision
        </h2>
        <span className="text-graphite flex items-center gap-2 text-xs">
          routed to <StatusTag status={decision.status} className="trace-route" />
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
          <div className="trace relative mt-4">
            <span className="trace-rail" aria-hidden="true" />
            <ol aria-label="Rule trace" className="relative flex flex-wrap gap-1.5">
              {decision.rule_trace.map((check) => (
                <li key={check.rule} className="trace-row">
                  <button
                    type="button"
                    aria-pressed={selected === check.rule}
                    aria-label={`${check.rule}, ${check.matched ? 'decided' : 'passed'}: ${check.reason}`}
                    title={check.reason}
                    onClick={() => setSelected(selected === check.rule ? null : check.rule)}
                    className={cn(
                      'trace-chip relative isolate inline-flex items-center gap-1 overflow-hidden px-2 py-1 text-xs font-bold',
                      check.matched ? 'trace-matched' : 'text-graphite',
                    )}
                  >
                    {check.matched ? <span className="trace-sweep" aria-hidden="true" /> : null}
                    {check.matched ? (
                      <Check aria-hidden="true" className="trace-node size-3.5" />
                    ) : (
                      <Minus aria-hidden="true" className="size-3" />
                    )}
                    {check.rule}
                  </button>
                </li>
              ))}
            </ol>
            {selectedCheck ? (
              <div className="rule-evidence border-ink mt-3 border-l-2 py-1 pl-3 text-sm">
                <p>
                  <span className="font-bold">{selectedCheck.rule}</span> · {selectedCheck.reason}
                </p>
                {showsPayout(selectedCheck) ? (
                  <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                    <div className="bg-sky p-2">
                      <dt>Estimated payout</dt>
                      <dd className="tabular font-bold">
                        {formatInr(decision.estimated_payable_inr)}
                      </dd>
                    </div>
                    <div className="bg-sky p-2">
                      <dt>Garage</dt>
                      <dd className="font-bold">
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

/** Replays the rule trace once per decision; reduced motion shows the finished trace. */
function useTracePlayback(decisionKey: string) {
  const root = useRef<HTMLElement>(null)
  useGSAP(
    () => {
      const rail = root.current?.querySelector<HTMLElement>('.trace-rail')
      const matched = root.current?.querySelector<HTMLElement>('.trace-matched')
      if (!rail) return
      // The line runs along the chips and stops at the middle of the deciding one.
      const chip = matched?.closest('li')
      const reach = chip
        ? chip.offsetLeft + chip.offsetWidth / 2
        : (rail.parentElement?.offsetWidth ?? 0)
      gsap.set(rail, { width: reach, top: chip ? chip.offsetTop + chip.offsetHeight / 2 : 0 })
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        const rows = gsap.utils.toArray<HTMLElement>('.trace-row')
        const step = 0.09
        gsap
          .timeline({ delay: 0.15 })
          .from(rows, { opacity: 0.15, y: 4, duration: 0.3, stagger: step, ease: 'power2.out' })
          .from(rail, { scaleX: 0, duration: rows.length * step, ease: 'none' }, 0)
          .from('.trace-sweep', { scaleX: 0, duration: 0.5, ease: 'expo.out' })
          .from('.trace-node', { scale: 0, duration: 0.4, ease: 'back.out(3)' }, '<')
          .fromTo(
            '.trace-route',
            { scale: 1.3, filter: 'brightness(2)' },
            { scale: 1, filter: 'brightness(1)', duration: 0.5, ease: 'expo.out' },
            '<0.15',
          )
      })
      return () => media.revert()
    },
    { scope: root, dependencies: [decisionKey], revertOnUpdate: true },
  )
  return root
}
