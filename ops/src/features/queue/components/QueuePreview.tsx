import { Link } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { RegistrationPlate } from '@claimdesk/shared/desk/RegistrationPlate'
import { CLAIM_TYPE_LABELS, formatDateTime } from '@claimdesk/shared/format'
import { useArrival } from '@claimdesk/shared/motion'

import { StatusTag } from '@/shared/components/StatusTag'
import { Button } from '@/shared/ui/button'

import type { QueueRow } from '../types'
import { OWNER_LABEL } from '../owner-label'

/** The selected claim at a glance: why it is here, who has it and the time limit. */
export function QueuePreview({ row, returnTo }: { row: QueueRow; returnTo: string }) {
  const body = useArrival<HTMLDivElement>(row.claim_id, {
    fromOpacity: 0.8,
    durationMs: 120,
    ease: 'power1.out',
  })
  return (
    <aside className="queue-preview" aria-label="Selected claim preview">
      <div ref={body}>
        <div className="queue-preview-head">
          <p className="queue-preview-id tabular">{row.claim_id}</p>
          <RegistrationPlate number={row.reg_no} />
        </div>
        <div className="queue-preview-body">
          <p className="font-medium">
            {row.holder_first_name} · {CLAIM_TYPE_LABELS[row.claim_type]} · {row.make_model}
          </p>
          <StatusTag status={row.status} />
          {row.reason ? <p className="text-sm">{row.reason}</p> : null}
          <dl className="queue-preview-facts">
            <div>
              <dt>Next owner</dt>
              <dd>{OWNER_LABEL[row.next_action_owner]}</dd>
            </div>
            {row.sla.deadline ? (
              <div>
                <dt>Deadline</dt>
                <dd className="tabular">{formatDateTime(row.sla.deadline)}</dd>
              </div>
            ) : null}
          </dl>
          <Button asChild className="w-full">
            <Link to={`/claims/${row.claim_id}`} state={{ returnTo }}>
              Open claim <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </aside>
  )
}
