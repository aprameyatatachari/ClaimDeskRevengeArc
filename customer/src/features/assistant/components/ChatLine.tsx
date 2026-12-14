import { Check, CircleDashed } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

import { describeToolCall } from '../tool-labels'
import type { ChatEntry } from '../use-assistant-chat'

/** One line of the chat. The assistant's lines list every step it took, in plain words. */
export function ChatLine({ entry }: { entry: ChatEntry }) {
  const isCustomer = entry.role === 'user'
  return (
    <li className={cn('flex flex-col', isCustomer ? 'items-end' : 'items-start')}>
      <span className="text-graphite text-xs font-bold">{isCustomer ? 'You' : 'ClaimDesk'}</span>
      {entry.toolCalls.length > 0 ? (
        <ul aria-label="What ClaimDesk checked" className="mt-1 space-y-0.5">
          {entry.toolCalls.map((call, index) => (
            // A turn's calls never reorder, so their position is a stable key.
            <li
              key={`${index}-${call.name}`}
              className="text-graphite flex items-center gap-1.5 text-sm"
            >
              {call.ok ? (
                <Check aria-hidden="true" className="size-3.5 shrink-0" />
              ) : (
                <CircleDashed aria-hidden="true" className="size-3.5 shrink-0" />
              )}
              {describeToolCall(call)}
            </li>
          ))}
        </ul>
      ) : null}
      <p
        className={cn(
          'mt-1 max-w-[42rem] text-lg leading-relaxed whitespace-pre-line',
          isCustomer && 'border-ink bg-paper-2 max-w-[85%] border-2 px-4 py-2.5 text-base',
        )}
      >
        {entry.content}
      </p>
    </li>
  )
}
