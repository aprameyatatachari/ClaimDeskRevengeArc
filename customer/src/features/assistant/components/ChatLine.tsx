import { Check, CircleDashed } from 'lucide-react'

import { cn } from '@/shared/lib/utils'

import { describeToolCall } from '../tool-labels'
import type { ChatEntry } from '../use-assistant-chat'

type Props = {
  entry: ChatEntry
  /** The customer's answers to this line's questions so far. */
  answers?: string[]
  /** The questions are still being answered: show them only up to the current one. */
  isAsking?: boolean
}

function Speaker({ isCustomer }: { isCustomer: boolean }) {
  return (
    <span className="text-graphite text-xs font-semibold">{isCustomer ? 'You' : 'ClaimDesk'}</span>
  )
}

function CustomerText({ text }: { text: string }) {
  return (
    <p className="bg-midnight text-ivory mt-1 max-w-[85%] rounded-lg rounded-br-sm px-4 py-2.5 text-base leading-relaxed whitespace-pre-line">
      {text}
    </p>
  )
}

function AssistantText({ text }: { text: string }) {
  return <p className="mt-1 max-w-[42rem] text-lg leading-relaxed whitespace-pre-line">{text}</p>
}

/**
 * One line of the chat. The assistant's lines list every step it took, in plain words, then
 * its questions one at a time, each followed by the customer's answer.
 */
export function ChatLine({ entry, answers = [], isAsking = false }: Props) {
  if (entry.role === 'user')
    return (
      <li className="flex flex-col items-end">
        <Speaker isCustomer />
        <CustomerText text={entry.content} />
      </li>
    )

  const total = entry.questions.length
  const shown = isAsking ? Math.min(answers.length + 1, total) : total
  return (
    <li className="flex flex-col items-start">
      <Speaker isCustomer={false} />
      {entry.toolCalls.length > 0 ? (
        <details className="my-2">
          <summary className="cursor-pointer text-sm font-semibold">What ClaimDesk checked</summary>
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
        </details>
      ) : null}
      {entry.content ? (
        <div
          className={
            entry.toolCalls.some((call) => call.ok && call.name === 'estimate_payout')
              ? 'receipt-pending'
              : ''
          }
        >
          <AssistantText text={entry.content} />
        </div>
      ) : null}
      {total > 0 ? (
        <ol aria-label="Questions" className="mt-3 w-full space-y-4">
          {entry.questions.slice(0, shown).map((question, index) => (
            <li key={index} className="flex flex-col">
              <div className="flex flex-col items-start">
                {total > 1 ? (
                  <span className="text-graphite text-xs font-semibold">
                    Question {index + 1} of {total}
                  </span>
                ) : null}
                <p
                  className={cn(
                    'mt-0.5 max-w-[42rem] text-lg leading-relaxed font-semibold',
                    isAsking && index === answers.length && 'marker-text',
                  )}
                >
                  {question}
                </p>
              </div>
              {answers[index] !== undefined ? (
                <div className="mt-2 flex flex-col items-end">
                  <Speaker isCustomer />
                  <CustomerText text={answers[index]} />
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  )
}
