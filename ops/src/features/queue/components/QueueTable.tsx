import { CLAIM_TYPE_LABELS, formatDate, formatInr } from '@claimdesk/shared/format'
import { useNavigate } from 'react-router'

import { cn } from '@/shared/lib/utils'
import { SlaBadge } from '@/shared/components/SlaBadge'
import { StatusTag } from '@/shared/components/StatusTag'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import type { QueueRow } from '../types'

const OWNER = { customer: 'Customer', ops: 'Ops', garage: 'Garage', none: '—' }

type Props = {
  rows: QueueRow[]
  selectedIndex: number
  onSelect: (index: number) => void
  now?: Date
}

/** The queue: one dense row per claim, oldest in status first. */
export function QueueTable({ rows, selectedIndex, onSelect, now }: Props) {
  const navigate = useNavigate()
  return (
    <Table className="text-sm">
      <TableHeader>
        <TableRow className="border-ink border-b-2 hover:bg-transparent">
          <TableHead className="w-28">Claim</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Flags</TableHead>
          <TableHead className="text-right">Est. payout</TableHead>
          <TableHead>Garage</TableHead>
          <TableHead>Waiting on</TableHead>
          <TableHead>SLA</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow
            key={row.claim_id}
            aria-selected={index === selectedIndex}
            onClick={() => navigate(`/claims/${row.claim_id}`)}
            onMouseEnter={() => onSelect(index)}
            className={cn(
              'border-hairline cursor-pointer',
              index === selectedIndex && 'bg-sky hover:bg-sky',
            )}
          >
            <TableCell className="align-top">
              <a
                href={`/claims/${row.claim_id}`}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(`/claims/${row.claim_id}`)
                }}
                className="font-extrabold underline-offset-2 hover:underline"
              >
                {row.claim_id}
              </a>
              <div className="text-graphite text-xs">{formatDate(row.reported_at)}</div>
            </TableCell>
            <TableCell className="align-top">
              <div className="font-semibold">
                {row.holder_first_name} · {CLAIM_TYPE_LABELS[row.claim_type]}
              </div>
              <div className="text-graphite text-xs">
                {row.make_model} · {row.reg_no} · {row.city}
              </div>
            </TableCell>
            <TableCell className="align-top">
              <StatusTag status={row.status} />
              {row.matched_rule ? (
                <div className="text-graphite mt-1 text-xs">{row.matched_rule}</div>
              ) : null}
            </TableCell>
            <TableCell className="max-w-48 align-top">
              <div className="flex flex-wrap gap-1">
                {row.flags.map((flag) => (
                  <span
                    key={flag}
                    className="border-ink border px-1 text-[0.6875rem] font-semibold"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </TableCell>
            <TableCell className="tabular text-right align-top font-bold">
              {formatInr(row.approved_amount_inr ?? row.estimated_payable_inr)}
            </TableCell>
            <TableCell className="align-top text-xs">
              {row.garage ? (
                <>
                  <div className="font-semibold">{row.garage.name}</div>
                  <div className="text-graphite">
                    {row.garage.network ? 'Network' : 'Non-network'}
                  </div>
                </>
              ) : (
                '—'
              )}
            </TableCell>
            <TableCell className="align-top text-xs font-semibold">
              {OWNER[row.next_action_owner]}
            </TableCell>
            <TableCell className="align-top">
              <SlaBadge sla={row.sla} now={now} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
