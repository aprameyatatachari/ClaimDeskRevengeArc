import { Link } from 'react-router'
import { CLAIM_TYPE_LABELS, formatDate, formatInr } from '@claimdesk/shared/format'

import { SlaBadge } from '@/shared/components/SlaBadge'
import { StatusTag } from '@/shared/components/StatusTag'

import { OWNER_LABEL } from '../owner-label'
import type { QueueRow } from '../types'

type Props = {
  rows: QueueRow[]
  selectedIndex: number
  onSelect: (index: number) => void
  returnTo: string
  now?: Date
}

/**
 * The queue as one aligned table: claim, customer and vehicle, status, SLA, money and who
 * moves next. The selected row is marked with the URL's `ticket`, so the place survives a
 * refresh and the way back from a claim.
 */
export function QueueTable({ rows, selectedIndex, onSelect, now, returnTo }: Props) {
  return (
    <div className="queue-table" role="table" aria-label="Claims">
      <div className="queue-head" role="row">
        <span role="columnheader">Claim</span>
        <span role="columnheader">Customer and vehicle</span>
        <span role="columnheader">Status</span>
        <span role="columnheader">SLA</span>
        <span role="columnheader" className="text-right">
          Amount
        </span>
        <span role="columnheader">Waiting on</span>
      </div>
      {rows.map((row, index) => (
        <QueueTableRow
          key={row.claim_id}
          row={row}
          isSelected={index === selectedIndex}
          onSelect={() => onSelect(index)}
          now={now}
          returnTo={returnTo}
        />
      ))}
    </div>
  )
}

type RowProps = {
  row: QueueRow
  isSelected: boolean
  onSelect: () => void
  returnTo: string
  now?: Date
}

// Matches the width at which the preview panel shows beside the queue (index.css).
const WIDE_SCREEN = '(min-width: 1536px)'

function QueueTableRow({ row, isSelected, onSelect, now, returnTo }: RowProps) {
  return (
    <div role="row" className="queue-row" aria-current={isSelected ? 'true' : undefined}>
      <span role="cell" className="queue-claim">
        <Link
          to={`/claims/${row.claim_id}`}
          state={{ returnTo }}
          onClick={(event) => {
            // On a wide screen a plain click previews; the preview's button opens the claim.
            if (
              event.detail > 0 &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.shiftKey &&
              window.matchMedia(WIDE_SCREEN).matches
            ) {
              event.preventDefault()
              onSelect()
            }
          }}
          className="queue-link tabular"
        >
          {row.claim_id}
        </Link>
        <span className="queue-sub tabular">{formatDate(row.incident_date)}</span>
      </span>
      <span role="cell" className="min-w-0">
        <span className="block truncate font-medium">
          {row.holder_first_name} · {CLAIM_TYPE_LABELS[row.claim_type]}
        </span>
        <span className="queue-sub block truncate">
          {row.make_model} · {row.reg_no} · {row.city}
        </span>
        {row.reason ? <span className="queue-reason">{row.reason}</span> : null}
      </span>
      <span role="cell" className="queue-status">
        <StatusTag status={row.status} />
        {row.escalation_label ? (
          <span className="queue-sub block">Escalated: {row.escalation_label}</span>
        ) : null}
        {row.flags.length > 0 ? (
          <span className="queue-flags" aria-label="Flags">
            {row.flags.map((flag) => (
              <span key={flag}>{flag}</span>
            ))}
          </span>
        ) : null}
      </span>
      <span role="cell">
        <SlaBadge sla={row.sla} now={now} />
      </span>
      <span role="cell" className="queue-amount">
        {row.payout_pending ? (
          <span className="queue-sub">Awaiting quote</span>
        ) : (
          <span className="tabular">
            {formatInr(row.approved_amount_inr ?? row.estimated_payable_inr)}
          </span>
        )}
        <span className="queue-sub block">
          {row.approved_amount_inr != null ? 'Approved' : 'Estimate'}
        </span>
      </span>
      <span role="cell" className="queue-owner">
        <span className="queue-sub queue-owner-label">Waiting on </span>
        {OWNER_LABEL[row.next_action_owner]}
        <span className="queue-sub block">
          {row.garage
            ? `${row.garage.name} · ${row.garage.network ? 'network' : 'non-network'}`
            : 'No garage'}
        </span>
      </span>
    </div>
  )
}
