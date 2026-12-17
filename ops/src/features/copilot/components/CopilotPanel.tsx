import { useState } from 'react'
import type { ClaimStatus } from '@claimdesk/shared/api-types'
import { LoaderCircle, RotateCcw, ScanSearch } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'

import type { CopilotReview, Recommendation } from '../api'
import { useCopilot } from '../use-copilot'
import { RecommendationCard } from './RecommendationCard'
import { ToolCallLog } from './ToolCallLog'

const REVIEWABLE: ClaimStatus[] = ['MANUAL_REVIEW', 'SENIOR_REVIEW']

type Props = {
  claimId: string
  status: ClaimStatus
  isOutcomePending: boolean
  onUse: (conversationId: string, recommendation: Recommendation) => void
  onDismiss: (conversationId: string) => void
  onClaimChanged: () => void
}

function ErrorLine({ message }: { message: string }) {
  return (
    <p role="alert" className="border-alarm bg-alarm-soft text-alarm border p-3 text-sm">
      {message}
    </p>
  )
}

function Working({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm font-bold">
      <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      {label}
    </p>
  )
}

/** The follow-up thread after the copilot's first answer, then a box to ask another. */
function FollowUps({
  review,
  isAsking,
  onAsk,
}: {
  review: CopilotReview
  isAsking: boolean
  onAsk: (message: string) => void
}) {
  const [question, setQuestion] = useState('')
  const thread = review.transcript.slice(2)
  const ask = () => {
    if (!question.trim()) return
    onAsk(question.trim())
    setQuestion('')
  }
  return (
    <div className="space-y-3">
      {thread.length > 0 ? (
        <ol className="space-y-2 text-sm">
          {thread.map((line, index) => (
            <li
              key={`${index}-${line.role}`}
              className={line.role === 'user' ? 'font-bold' : 'bg-paper-2 p-3'}
            >
              {line.role === 'user' ? `You asked: ${line.content}` : line.content}
            </li>
          ))}
        </ol>
      ) : null}
      {isAsking ? <Working label="Looking into it…" /> : null}
      <div className="flex gap-2">
        <Label htmlFor="copilot-question" className="sr-only">
          Ask the copilot a follow-up
        </Label>
        <Textarea
          id="copilot-question"
          rows={1}
          placeholder="Ask why, or what to check…"
          className="border-ink min-h-10"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              ask()
            }
          }}
        />
        <Button
          variant="outline"
          className="border-ink h-10 border-2 font-bold"
          disabled={isAsking || !question.trim()}
          onClick={ask}
        >
          Ask
        </Button>
      </div>
    </div>
  )
}

/**
 * Level 3B: ask the copilot to investigate a claim in review. It proposes a decision with
 * reasons and clause references; the reviewer applies, edits or dismisses it.
 */
export function CopilotPanel({
  claimId,
  status,
  isOutcomePending,
  onUse,
  onDismiss,
  onClaimChanged,
}: Props) {
  const [instruction, setInstruction] = useState('')
  const copilot = useCopilot(claimId, onClaimChanged)
  const isReviewable = REVIEWABLE.includes(status)
  const latest = copilot.latest.data ?? null
  const recommendation = latest?.recommendation ?? null

  if (copilot.status.isPending || copilot.status.isError) return null
  if (!copilot.isEnabled) {
    if (!isReviewable) return null
    return (
      <p className="border-ink text-graphite border-2 border-dashed p-4 text-sm">
        The reviewer copilot is off. Set <code className="font-mono">CLAIMDESK_LLM_API_KEY</code> in{' '}
        <code className="font-mono">backend/.env</code> to turn it on.
      </p>
    )
  }
  if (!isReviewable && !latest) return null

  const runReview = () => copilot.review.mutate(instruction)
  return (
    <section aria-labelledby="copilot-title" className="border-ink border-2">
      <div className="border-ink bg-paper-2 flex flex-wrap items-center justify-between gap-2 border-b-2 px-4 py-2">
        <h2 id="copilot-title" className="text-sm font-black">
          Reviewer copilot
        </h2>
        <span className="text-graphite text-xs">It proposes. You decide.</span>
      </div>
      <div className="space-y-4 p-4">
        {copilot.review.isPending ? (
          <div className="space-y-1">
            <Working label={`Reviewing ${claimId}…`} />
            <p className="text-graphite text-xs">
              Reading the claim, policy, claim history, payout and rules. Usually under a minute.
            </p>
          </div>
        ) : latest ? (
          <>
            {latest.transcript[1] ? (
              <p className="text-base leading-relaxed">{latest.transcript[1].content}</p>
            ) : null}
            {recommendation ? (
              <RecommendationCard
                recommendation={recommendation}
                outcome={latest.outcome}
                isBusy={isOutcomePending}
                onUse={() => onUse(latest.conversation_id, recommendation)}
                onDismiss={() => onDismiss(latest.conversation_id)}
              />
            ) : (
              <p className="border-ink border-2 border-dashed p-3 text-sm">
                No recommendation this time. Ask a follow-up, or review again with a note.
              </p>
            )}
            <ToolCallLog calls={latest.tool_calls} />
            <FollowUps
              review={latest}
              isAsking={copilot.followUp.isPending}
              onAsk={(message) =>
                copilot.followUp.mutate({ conversationId: latest.conversation_id, message })
              }
            />
            {copilot.followUp.isError ? (
              <ErrorLine message={copilot.followUp.error.message} />
            ) : null}
            {isReviewable ? (
              <Button
                variant="ghost"
                className="h-8 px-0 text-sm font-bold underline-offset-4 hover:underline"
                onClick={runReview}
              >
                <RotateCcw aria-hidden="true" className="size-3.5" />
                Review again
              </Button>
            ) : null}
          </>
        ) : (
          <>
            <Button className="h-10 w-full font-bold" onClick={runReview}>
              <ScanSearch aria-hidden="true" />
              Review {claimId}
            </Button>
            <details className="text-sm">
              <summary className="text-graphite cursor-pointer text-xs font-bold underline-offset-4 hover:underline">
                Point it at something
              </summary>
              <div className="mt-2 space-y-1.5">
                <Label htmlFor="copilot-instruction">Anything to focus on? (optional)</Label>
                <Textarea
                  id="copilot-instruction"
                  rows={2}
                  className="border-ink"
                  placeholder="For example: the garage says the bumper was already cracked."
                  value={instruction}
                  onChange={(event) => setInstruction(event.target.value)}
                />
              </div>
            </details>
          </>
        )}
        {copilot.review.isError ? <ErrorLine message={copilot.review.error.message} /> : null}
        {copilot.latest.isError ? <ErrorLine message={copilot.latest.error.message} /> : null}
      </div>
    </section>
  )
}
