import { formatDateTime } from '@claimdesk/shared/format'
import { Link } from 'react-router'

import { cn } from '@/shared/lib/utils'

import type { OutboxMessage } from '@/features/claim/types'

/** Sent messages, newest first. Ops-lead alerts stand out from customer messages. */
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
    <ol className="divide-hairline divide-y text-sm">
      {messages.map((message, index) => (
        <li key={message.notification_id ?? `${message.at}-${index}`} className="px-4 py-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={cn(
                'px-1 font-bold',
                message.recipient === 'ops_lead' ? 'bg-alarm text-paper' : 'bg-sky',
              )}
            >
              {message.recipient === 'ops_lead' ? 'Ops lead' : 'Customer'}
            </span>
            <span className="font-bold">{message.template}</span>
            {showClaim && message.claim_id ? (
              <Link
                to={`/claims/${message.claim_id}`}
                className="font-bold underline underline-offset-2"
              >
                {message.claim_id}
              </Link>
            ) : null}
            <time className="text-graphite ml-auto" dateTime={message.at}>
              {formatDateTime(message.at)}
            </time>
          </div>
          <p className="mt-0.5">{message.message}</p>
        </li>
      ))}
    </ol>
  )
}
