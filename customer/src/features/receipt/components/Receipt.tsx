import type { ReactNode } from 'react'

import type { Payout } from '@claimdesk/shared/api-types'
import { formatInr, PART_TYPE_LABELS } from '@claimdesk/shared/format'

import { Term } from '@/shared/components/Term'
import { cn } from '@/shared/lib/utils'

import { lineKeys } from '../receipt-diff'
import { useReceiptFeedback } from '../use-receipt-feedback'

/** Where the figures come from. Each reads differently so they are never confused. */
export type ReceiptSource = 'sample' | 'estimate'

const TOTAL_LABEL: Record<ReceiptSource, string> = {
  sample: 'Example payout',
  estimate: 'Estimated payout',
}
const SOURCE_TAG: Record<ReceiptSource, string> = { sample: 'Example', estimate: 'Estimate' }

type Props = {
  payout: Payout
  source: ReceiptSource
  title: string
  /** One line under the title: the sample vehicle, or the real vehicle's age. */
  meta: ReactNode
  /** The claim or example these figures belong to; changes are only highlighted within one. */
  compareKey: string
  approvedAmountInr?: number | null
  ncbAtStakeInr?: number
  /** Marks the receipt as being recalculated; the last figures stay readable meanwhile. */
  isUpdating?: boolean
  rowIds?: (string | undefined)[]
  selectedRow?: string
  onSelectRow?: (rowId: string) => void
  className?: string
}

/**
 * A payout as an itemised service receipt: every line, every deduction, one ruled total.
 * The landing example, live filing and the claim page all use it, each with its own source.
 */
export function Receipt({
  payout,
  source,
  title,
  meta,
  compareKey,
  approvedAmountInr,
  ncbAtStakeInr,
  isUpdating = false,
  rowIds,
  selectedRow,
  onSelectRow,
  className,
}: Props) {
  const root = useReceiptFeedback({ payout, compareKey, rowIds })
  const isTheft = payout.method === 'theft'
  const keys = lineKeys(payout, rowIds)
  const depreciation = payout.gross_estimate_inr - payout.after_depreciation_inr
  const isApproved = approvedAmountInr != null
  const totalLabel = TOTAL_LABEL[source]

  return (
    <section
      ref={root}
      className={cn('receipt', className)}
      data-source={isApproved ? 'approved' : source}
      aria-label={title}
      aria-busy={isUpdating || undefined}
    >
      <header className="receipt-head">
        <div className="flex items-start justify-between gap-3">
          <h3 className="receipt-title">{title}</h3>
          <span className="receipt-tag">{isApproved ? 'Approved' : SOURCE_TAG[source]}</span>
        </div>
        <p className="receipt-meta">{meta}</p>
      </header>

      {isTheft ? (
        <p className="receipt-note">
          For theft we pay your <Term term="IDV" /> of{' '}
          <span className="tabular">{formatInr(payout.idv_inr)}</span>, less the deductible.
        </p>
      ) : payout.lines.length === 0 ? (
        <p className="receipt-note">Add the garage’s estimate lines to see your payout.</p>
      ) : (
        <>
          <div className="receipt-columns" aria-hidden="true">
            <span>Item</span>
            <span>Quoted</span>
            <span>We pay</span>
          </div>
          <ol className="receipt-lines">
            {payout.lines.map((line, index) => {
              const rowId = rowIds?.[index]
              const depreciated = line.depreciation_percent > 0
              return (
                <li
                  key={keys[index]}
                  data-line-key={keys[index]}
                  data-selected={(selectedRow !== undefined && selectedRow === rowId) || undefined}
                  className="receipt-line"
                >
                  <span className="receipt-flash" data-line-flash aria-hidden="true" />
                  <span className="receipt-item">
                    {onSelectRow && rowId ? (
                      <button
                        type="button"
                        aria-label={`View estimate item ${index + 1}, ${line.item}`}
                        onClick={() => onSelectRow(rowId)}
                      >
                        {line.item}
                      </button>
                    ) : (
                      line.item
                    )}
                    <span className="receipt-item-meta">
                      {PART_TYPE_LABELS[line.part_type] ?? line.part_type}
                      {depreciated
                        ? ` · ${line.depreciation_percent}% depreciation`
                        : ' · no depreciation'}
                    </span>
                  </span>
                  <span className="receipt-quoted tabular">
                    <span className="sr-only">Quoted </span>
                    {formatInr(line.amount_inr)}
                  </span>
                  <span className="receipt-paid tabular">
                    <span className="sr-only">We pay </span>
                    {formatInr(line.after_depreciation_inr)}
                  </span>
                </li>
              )
            })}
          </ol>
        </>
      )}

      <dl className="receipt-sums">
        <div>
          <dt>{isTheft ? 'Insured value' : 'Garage estimate'}</dt>
          <dd className="tabular">
            {formatInr(isTheft ? payout.idv_inr : payout.gross_estimate_inr)}
          </dd>
        </div>
        {!isTheft && payout.zero_dep_applied ? (
          <div>
            <dt>
              <Term term="zero-dep">Zero-dep cover</Term> applied
            </dt>
            <dd>full part prices</dd>
          </div>
        ) : null}
        {!isTheft && depreciation > 0 ? (
          <div>
            <dt>
              Less <Term term="depreciation" />
            </dt>
            <dd className="tabular">−{formatInr(depreciation)}</dd>
          </div>
        ) : null}
        <div>
          <dt>
            Less <Term term="deductible" />
          </dt>
          <dd className="tabular">−{formatInr(payout.deductible_inr)}</dd>
        </div>
        {payout.capped_at_idv ? (
          <div>
            <dt>
              Capped at your <Term term="IDV" />
            </dt>
            <dd className="tabular">{formatInr(payout.idv_inr)}</dd>
          </div>
        ) : null}
      </dl>

      <div className="receipt-total">
        <hr className="receipt-rule" data-receipt-rule />
        <div className="receipt-total-row">
          <span className="receipt-total-label">{totalLabel}</span>
          <span className="receipt-total-figure">
            <span className="tabular" aria-hidden="true">
              {formatInr(payout.payout_inr)}
            </span>
            <span className="receipt-total-mark" data-total-mark aria-hidden="true" />
          </span>
        </div>
        <p className="sr-only" role="status">
          {isUpdating ? 'Updating the estimate' : `${totalLabel} ${formatInr(payout.payout_inr)}`}
        </p>
      </div>

      {isApproved ? (
        <div className="receipt-approved">
          <span>Approved payout</span>
          <span className="tabular">{formatInr(approvedAmountInr)}</span>
        </div>
      ) : null}
      {ncbAtStakeInr != null && payout.payout_inr > 0 && ncbAtStakeInr > payout.payout_inr ? (
        <p className="receipt-advice">
          Your <Term term="NCB" /> is worth{' '}
          <span className="tabular">{formatInr(ncbAtStakeInr)}</span> at renewal, more than this
          claim pays. You’ll get to choose whether to claim.
        </p>
      ) : null}
    </section>
  )
}
