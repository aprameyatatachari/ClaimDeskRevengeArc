import { formatDateTime } from '@claimdesk/shared/format'
import { Mail } from 'lucide-react'

import type { InboxMessage } from '../types'

/** Copies of every message we sent about this claim, so nothing gets lost in SMS. */
export function MessagesList({ messages }: { messages: InboxMessage[] }) {
  return (
    <section aria-labelledby="messages-title">
      <h2 id="messages-title" className="text-lg font-black">
        Messages from us
      </h2>
      {messages.length === 0 ? (
        <p className="text-graphite mt-2 text-sm">No messages yet.</p>
      ) : (
        <ul className="divide-hairline border-ink mt-3 divide-y border-y-2">
          {[...messages].reverse().map((message, index) => (
            <li key={`${message.at}-${index}`} className="flex gap-3 py-3">
              <Mail aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="text-graphite text-xs font-bold">{formatDateTime(message.at)}</p>
                <p className="mt-0.5 text-sm">{message.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
