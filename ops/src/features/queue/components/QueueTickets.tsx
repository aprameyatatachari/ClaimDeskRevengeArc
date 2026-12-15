import { TicketStub } from '@claimdesk/shared/desk/TicketStub'
import { CLAIM_TYPE_LABELS, formatInr } from '@claimdesk/shared/format'
import { Link } from 'react-router'

import { SlaBadge } from '@/shared/components/SlaBadge'
import { StatusTag } from '@/shared/components/StatusTag'

import type { QueueRow } from '../types'

const OWNER = { customer: 'Customer', ops: 'Ops', garage: 'Garage', none: '—' }

type Props = {
  rows: QueueRow[]
  selectedIndex: number
  onSelect: (index: number) => void
  returnTo: string
  now?: Date
}

/** The queue as claim tickets on the desk: stub with the ID and clock, body with the case. */
export function QueueTickets({ rows, selectedIndex, onSelect, now, returnTo }: Props) {
  return (
    <ol aria-label="Claims" className="ticket-table space-y-3 p-3">
      {rows.map((row, index) => {
        const selected = index === selectedIndex
        return (
          <li
            key={row.claim_id}
            aria-current={selected ? 'true' : undefined}
            className="ticket grid grid-cols-[6.6rem_minmax(0,1fr)] text-sm sm:grid-cols-[8rem_minmax(0,1fr)]"
          >
            <TicketStub
              date={row.incident_date}
              reference={
                <Link
                  to={`/claims/${row.claim_id}`}
                  state={{ returnTo }}
                  onClick={(event) => {
                    if (
                      event.detail > 0 &&
                      !event.ctrlKey &&
                      !event.metaKey &&
                      !event.shiftKey &&
                      window.matchMedia('(min-width: 1280px)').matches
                    ) {
                      event.preventDefault()
                      onSelect(index)
                    }
                  }}
                  className="text-lg leading-none font-black tracking-tight after:absolute after:inset-0 focus-visible:outline-none"
                >
                  {row.claim_id}
                </Link>
              }
            >
              <SlaBadge sla={row.sla} now={now} />
            </TicketStub>
            <div className="ticket-perforation grid gap-x-6 gap-y-2 p-3 pl-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <p className="font-bold">
                  {row.holder_first_name} · {CLAIM_TYPE_LABELS[row.claim_type]}
                </p>
                <p className="text-graphite truncate text-xs">
                  {row.make_model} · {row.reg_no} · {row.city}
                </p>
                {row.reason ? <p className="mt-1 line-clamp-1 text-xs">{row.reason}</p> : null}
              </div>
              <div className="min-w-0 space-y-1">
                <StatusTag status={row.status} />
                {row.escalation_label ? (
                  <p className="text-xs font-semibold">Escalated: {row.escalation_label}</p>
                ) : null}
                {row.flags.length > 0 ? (
                  <ul aria-label="Flags" className="flex flex-wrap gap-1">
                    {row.flags.map((flag) => (
                      <li key={flag} className="border-ink border px-1 text-xs font-semibold">
                        {flag}
                      </li>
                    ))}
                  </ul>
                ) : null}
                <p className="text-graphite text-xs">
                  {row.garage
                    ? `${row.garage.name} · ${row.garage.network ? 'network' : 'non-network'}`
                    : 'No garage'}
                </p>
              </div>
              <div className="text-right">
                <p className="tabular text-xl font-black">
                  {row.payout_pending
                    ? 'Awaiting quote'
                    : formatInr(row.approved_amount_inr ?? row.estimated_payable_inr)}
                </p>
                <p className="text-xs font-semibold">Waiting on {OWNER[row.next_action_owner]}</p>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
