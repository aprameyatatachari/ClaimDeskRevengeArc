import { formatDateTime } from '@claimdesk/shared/format'

import type { InboxMessage } from '../types'

/** Copies of every message we sent about this claim, so nothing gets lost in SMS. */
export function MessagesList({ messages }: { messages: InboxMessage[] }) {
  return (
    <section aria-labelledby="messages-title">
      <h2 id="messages-title" className="desk-h3">
        Messages from us
      </h2>
      {messages.length === 0 ? (
        <p className="text-graphite mt-3 text-sm">No messages yet.</p>
      ) : (
        <ul className="message-list">
          {[...messages].reverse().map((message, index) => (
            <li key={`${message.at}-${index}`}>
              <time dateTime={message.at}>{formatDateTime(message.at)}</time>
              <p>{message.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
