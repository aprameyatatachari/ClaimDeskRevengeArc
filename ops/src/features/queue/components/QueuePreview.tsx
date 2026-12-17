import { useViewArrival } from '@claimdesk/shared/motion'
import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'
import { formatDateTime } from '@claimdesk/shared/format'
import { Button } from '@/shared/ui/button'
import type { QueueRow } from '../types'

/** The selected queue ticket, with its current owner and time limit. */
export function QueuePreview({ row, returnTo }: { row: QueueRow; returnTo: string }) {
  const arrival = useViewArrival<HTMLDivElement>(row.claim_id, 10)
  return (
    <aside
      className="queue-preview receipt-sheet sticky top-20 hidden self-start xl:block"
      aria-label="Selected claim preview"
    >
      <div className="bg-ink text-paper space-y-3 p-5">
        <h2 className="text-2xl font-black">{row.claim_id}</h2>
        <RegistrationPlate number={row.reg_no} />
      </div>
      <div ref={arrival} className="space-y-4 p-5">
        <p className="font-bold">{row.make_model}</p>
        {row.reason && <p>{row.reason}</p>}
        <dl className="space-y-2 border-y border-dashed py-3 text-sm">
          <div>
            <dt>Next owner</dt>
            <dd className="font-bold">
              {
                { ops: 'Claims team', customer: 'Customer', garage: 'Garage', none: 'Complete' }[
                  row.next_action_owner
                ]
              }
            </dd>
          </div>
          {row.sla.deadline && (
            <div>
              <dt>Deadline</dt>
              <dd className="tabular font-bold">{formatDateTime(row.sla.deadline)}</dd>
            </div>
          )}
        </dl>
        <Button asChild>
          <Link to={`/claims/${row.claim_id}`} state={{ returnTo }}>
            Open claim <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </aside>
  )
}
