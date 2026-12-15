import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ArrowRight, LoaderCircle } from 'lucide-react'
import { agentsStatusKey, fetchAgentsStatus } from '@claimdesk/shared/agents'

import { Button } from '@/shared/ui/button'
import { PageMessage } from '@/shared/components/PageMessage'
import { Skeleton } from '@/shared/ui/skeleton'

import { useAssistantChat } from '../use-assistant-chat'
import { ChatComposer } from './ChatComposer'
import { ChatLine } from './ChatLine'

const STARTERS = [
  'Someone hit my car while it was parked',
  'My windscreen cracked on the highway',
  'My car was stolen last night',
  'Flood water got into my car',
]

/**
 * Level 3A: describe the incident in your own words. The assistant asks for what's
 * missing, shows a summary, and files only after the customer says yes.
 */
export function AssistantPage() {
  const status = useQuery({ queryKey: agentsStatusKey, queryFn: fetchAgentsStatus })
  const chat = useAssistantChat()
  const [draft, setDraft] = useState('')
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [chat.entries.length, chat.pendingAnswers.length, chat.send.isPending])

  if (status.isPending)
    return (
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-8">
        <Skeleton className="h-14 w-3/4" />
        <Skeleton className="h-24" />
      </div>
    )
  if (status.isError || !status.data.enabled)
    return (
      <div className="mx-auto max-w-2xl px-4 py-8">
        <PageMessage
          title="The assistant isn't available right now"
          detail="You can still file your claim with the step-by-step form. It takes a few minutes."
        />
        <Button asChild className="mt-4 h-12 px-5 text-base font-bold">
          <Link to="/claims/new">Use the claim form</Link>
        </Button>
      </div>
    )

  const send = (message: string) => {
    setDraft('')
    chat.submit(message, () => setDraft(message))
  }
  return (
    <div className="mx-auto flex max-w-2xl flex-col px-4 pt-8 md:pt-12">
      <h1 className="text-headline md:text-display font-black">Tell us what happened.</h1>
      <p className="text-graphite mt-2 text-lg">
        In your own words. We'll ask for anything missing, show you a summary, and file only when
        you say yes.{' '}
        <Link to="/claims/new" className="text-ink font-bold underline underline-offset-4">
          Prefer a form?
        </Link>
      </p>

      {chat.entries.length === 0 ? (
        <div className="mt-8">
          <p className="text-sm font-bold">Start with one of these, or write your own:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {STARTERS.map((starter) => (
              <li key={starter}>
                <Button
                  variant="outline"
                  className="border-ink h-auto border-2 px-3 py-2 text-left font-semibold whitespace-normal"
                  onClick={() => setDraft(starter)}
                >
                  {starter}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ol aria-label="Conversation" aria-live="polite" className="mt-8 space-y-6 pb-6">
          {chat.entries.map((entry, index) => {
            // Answers to questions are shown under each question, not as one numbered message.
            if (entry.role === 'user' && entry.answers.length > 0) return null
            const next = chat.entries[index + 1]
            const isLast = index === chat.entries.length - 1
            return (
              <ChatLine
                key={entry.id}
                entry={entry}
                answers={isLast ? chat.pendingAnswers : (next?.answers ?? [])}
                isAsking={isLast && chat.currentQuestion !== null}
              />
            )
          })}
        </ol>
      )}

      {chat.send.isPending ? (
        <p role="status" className="text-graphite flex items-center gap-2 pb-6 text-sm font-bold">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          Checking…
        </p>
      ) : null}
      {chat.send.isError ? (
        <p role="alert" className="border-alarm bg-alarm-soft mb-6 border-2 p-4 text-sm">
          <span className="text-alarm font-bold">That didn't send.</span> {chat.send.error.message}{' '}
          Your message is back in the box below.
        </p>
      ) : null}
      {chat.filedClaimId ? (
        <div className="border-ink bg-marker mb-6 border-2 p-4">
          <p className="text-lg font-black">Claim {chat.filedClaimId} is filed.</p>
          {chat.filedNote ? <p className="mt-1">{chat.filedNote}</p> : null}
          <p className="mt-1">
            Add photos of the damage next. We can't take them in this chat, and your claim waits for
            them.
          </p>
          <Button asChild className="mt-3 h-11 px-4 font-bold">
            <Link to={`/claims/${chat.filedClaimId}`}>
              Open my claim
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      ) : null}
      {/* Scroll margin keeps the newest line clear of the sticky composer. */}
      <div ref={end} className="scroll-mb-32" />

      <ChatComposer
        draft={draft}
        onDraftChange={setDraft}
        isSending={chat.send.isPending}
        onSend={send}
        question={
          chat.currentQuestion && chat.questionCount > 1
            ? `Answer question ${chat.pendingAnswers.length + 1} of ${chat.questionCount}`
            : null
        }
      />
      {chat.entries.length > 0 ? (
        <button
          type="button"
          className="text-graphite self-start pb-6 text-sm underline underline-offset-4"
          onClick={() => {
            chat.startOver()
            setDraft('')
          }}
        >
          Start a new chat
        </button>
      ) : (
        <div className="pb-6" />
      )}
    </div>
  )
}
