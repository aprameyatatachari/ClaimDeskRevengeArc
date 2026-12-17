import type { ReactNode } from 'react'
import { formatDate } from '../format'

/** The incident date and claim reference printed on the detachable end of a ticket. */
export function TicketStub({
  reference,
  date,
  children,
}: {
  reference: ReactNode
  date: string
  children?: ReactNode
}) {
  return (
    <div className="ticket-stub">
      <span>Claim</span>
      <strong>{reference}</strong>
      <time dateTime={date}>{formatDate(date)}</time>
      {children}
    </div>
  )
}
