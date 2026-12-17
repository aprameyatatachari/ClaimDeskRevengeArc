import { formatDateTime } from '@claimdesk/shared/format'
import { Link } from 'react-router'

import type { OutboxMessage } from '@/features/claim/types'

/**
 * Sent messages, newest first, in aligned columns: when, to whom, which template and claim,
 * then the words. Ops-lead alerts carry their own marker so they stand out from customer mail.
 */
export function OutboxList({
  messages,
  showClaim = false,
}: {
  messages: OutboxMessage[]
  showClaim?: boolean
}) {
  if (messages.length === 0)
    return <p className="text-graphite px-4 py-3 text-sm">No messages recorded yet.</p>
  return (
    <ol className="outbox-list" data-with-claim={showClaim || undefined}>
      {messages.map((message, index) => (
        <li key={message.notification_id ?? `${message.at}-${index}`} className="outbox-row">
          <time className="outbox-when tabular" dateTime={message.at}>
            {formatDateTime(message.at)}
          </time>
          <span className="outbox-to" data-recipient={message.recipient}>
            {message.recipient === 'ops_lead' ? 'Ops lead' : 'Customer'}
          </span>
          <span className="outbox-template">{message.template}</span>
          {showClaim ? (
            <span className="outbox-claim tabular">
              {message.claim_id ? (
                <Link to={`/claims/${message.claim_id}`} className="text-link">
                  {message.claim_id}
                </Link>
              ) : (
                '—'
              )}
            </span>
          ) : null}
          <p className="outbox-message">{message.message}</p>
        </li>
      ))}
    </ol>
  )
}
