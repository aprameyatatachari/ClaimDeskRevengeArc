import { useRef } from 'react'

import type { Payout } from '@claimdesk/shared/api-types'
import { formatInr, PART_TYPE_LABELS } from '@claimdesk/shared/format'

import { Term } from '@/shared/components/Term'
import { gsap, MOTION_OK, useGSAP } from '@/shared/lib/motion'
import { cn } from '@/shared/lib/utils'

type Props = {
  payout: Payout
  ncbAtStakeInr?: number
  /** "estimate" while filing; "approved" once a human or the fast track approved an amount. */
  approvedAmountInr?: number | null
  className?: string
}

const COUNT_DURATION_S = 0.6

/** The payout as a printed receipt: every line, every deduction, one total. */
export function PayoutReceipt({ payout, ncbAtStakeInr, approvedAmountInr, className }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const total = useRef<HTMLSpanElement>(null)
  const shown = useRef({ value: payout.payout_inr })

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add(MOTION_OK, () => {
        gsap.to(shown.current, {
          value: payout.payout_inr,
          duration: COUNT_DURATION_S,
          ease: 'expo.out',
          onUpdate: () => {
            if (total.current) total.current.textContent = formatInr(shown.current.value)
          },
        })
      })
      media.add('(prefers-reduced-motion: reduce)', () => {
        shown.current.value = payout.payout_inr
        if (total.current) total.current.textContent = formatInr(payout.payout_inr)
      })
    },
    { scope: root, dependencies: [payout.payout_inr] },
  )

  const isTheft = payout.method === 'theft'
  return (
    <div ref={root} className={cn('border-ink bg-paper border-2', className)}>
      <div className="border-ink flex items-baseline justify-between border-b-2 px-4 py-3">
        <h3 className="text-sm font-extrabold tracking-[0.06em] uppercase">
          {approvedAmountInr ? 'Your payout' : 'Your payout estimate'}
        </h3>
        <span className="text-muted-foreground text-xs">
          Car age {payout.car_age_months} months
        </span>
      </div>

      {isTheft ? (
        <p className="px-4 py-3 text-sm">
          For theft we pay your <Term term="IDV" /> of {formatInr(payout.idv_inr)}, less the
          deductible.
        </p>
      ) : (
        <ul className="divide-hairline divide-y px-4">
          {payout.lines.length === 0 ? (
            <li className="text-muted-foreground py-3 text-sm">
              Add the garage's estimate lines to see your payout.
            </li>
          ) : null}
          {payout.lines.map((line, index) => (
            <li key={`${line.item}-${index}`} className="grid grid-cols-[1fr_auto] gap-x-3 py-2.5">
              <span className="font-semibold">{line.item}</span>
              <span className="tabular text-right">{formatInr(line.amount_inr)}</span>
              <span className="text-muted-foreground text-xs">
                {PART_TYPE_LABELS[line.part_type] ?? line.part_type}
                {line.depreciation_percent > 0
                  ? ` · ${line.depreciation_percent}% depreciation`
                  : ' · no depreciation'}
              </span>
              <span className="tabular text-muted-foreground text-right text-xs">
                {formatInr(line.after_depreciation_inr)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <dl className="border-ink space-y-1 border-t-2 border-dashed px-4 py-3 text-sm">
        {payout.zero_dep_applied ? (
          <div className="flex justify-between gap-3">
            <dt>
              <Term term="zero-dep">Zero-dep add-on</Term> applied
            </dt>
            <dd className="text-right">full part prices</dd>
          </div>
        ) : null}
        {!isTheft ? (
          <div className="flex justify-between gap-3">
            <dt>
              After <Term term="depreciation" />
            </dt>
            <dd className="tabular">{formatInr(payout.after_depreciation_inr)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-3">
          <dt>
            Less <Term term="deductible" />
          </dt>
          <dd className="tabular">−{formatInr(payout.deductible_inr)}</dd>
        </div>
        {payout.capped_at_idv ? (
          <div className="flex justify-between gap-3">
            <dt>
              Capped at your <Term term="IDV" />
            </dt>
            <dd className="tabular">{formatInr(payout.idv_inr)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="bg-ink text-paper flex items-end justify-between gap-3 px-4 py-4">
        <span className="text-sm font-bold">
          {approvedAmountInr ? 'Estimated by the rules' : 'You could get'}
        </span>
        <span
          ref={total}
          className="tabular text-4xl font-black tracking-[-0.04em]"
          aria-live="polite"
        >
          {formatInr(payout.payout_inr)}
        </span>
      </div>
      {approvedAmountInr ? (
        <div className="bg-mint text-mint-ink flex items-center justify-between px-4 py-3">
          <span className="text-sm font-bold">Approved amount</span>
          <span className="tabular text-2xl font-black">{formatInr(approvedAmountInr)}</span>
        </div>
      ) : null}
      {ncbAtStakeInr && payout.payout_inr > 0 && ncbAtStakeInr > payout.payout_inr ? (
        <p className="bg-marker px-4 py-3 text-sm font-semibold">
          Heads up: your <Term term="NCB" /> is worth {formatInr(ncbAtStakeInr)} at renewal, more
          than this claim pays. You'll get to choose whether to claim.
        </p>
      ) : null}
    </div>
  )
}
