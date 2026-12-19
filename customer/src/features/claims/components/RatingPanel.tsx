import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Textarea } from '@/shared/ui/textarea'

import { claimKeys, rateClaim } from '../api'
import type { ClaimDetail } from '../types'

const SCORE_LABELS = ['Very poor', 'Poor', 'Okay', 'Good', 'Very good']
const MAX_COMMENT_LENGTH = 500

/** One question once a claim is finished. Optional, and the answer can be changed. */
export function RatingPanel({ claim }: { claim: ClaimDetail }) {
  const { claim_id: claimId, rating } = claim
  const queryClient = useQueryClient()
  const [isEditing, setIsEditing] = useState(rating === null)
  const [score, setScore] = useState(rating?.score ?? null)
  const [comment, setComment] = useState(rating?.comment ?? '')
  const save = useMutation({
    mutationFn: (chosen: number) => rateClaim(claimId, chosen, comment.trim()),
    onSuccess: (updated) => {
      queryClient.setQueryData(claimKeys.detail(claimId), updated)
      setIsEditing(false)
    },
  })

  if (!isEditing && rating)
    return (
      <section aria-labelledby="rating-title" className="task-panel">
        <h2 id="rating-title" className="task-title flex items-center gap-2">
          <CircleCheck aria-hidden="true" className="size-5" />
          Thanks for telling us
        </h2>
        <p role="status" className="mt-2 text-sm">
          You rated this claim {rating.score} of 5, {SCORE_LABELS[rating.score - 1].toLowerCase()}.
        </p>
        {rating.comment ? (
          <p className="text-graphite mt-1 text-sm break-words">“{rating.comment}”</p>
        ) : null}
        <button type="button" className="text-link mt-3 text-sm" onClick={() => setIsEditing(true)}>
          Change my answer
        </button>
      </section>
    )

  return (
    <section aria-labelledby="rating-title" className="task-panel">
      <h2 id="rating-title" className="task-title">
        How did we handle this claim?
      </h2>
      <p className="text-graphite mt-1 text-sm">
        It won’t change the decision. Your answer goes to the claims team.
      </p>
      <RadioGroup
        aria-labelledby="rating-title"
        className="rating-scale"
        value={score === null ? '' : String(score)}
        onValueChange={(value) => setScore(Number(value))}
      >
        {SCORE_LABELS.map((label, index) => (
          <Label key={label} htmlFor={`rating-${index + 1}`} className="rating-choice">
            <RadioGroupItem
              id={`rating-${index + 1}`}
              value={String(index + 1)}
              className="sr-only"
            />
            <strong>{index + 1}</strong> {label}
          </Label>
        ))}
      </RadioGroup>
      {score === null ? null : (
        <div className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="rating-comment">
              What made it {SCORE_LABELS[score - 1].toLowerCase()}? (optional)
            </Label>
            <Textarea
              id="rating-comment"
              rows={3}
              maxLength={MAX_COMMENT_LENGTH}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </div>
          {save.isError ? (
            <p role="alert" className="form-alert">
              {save.error.message}
            </p>
          ) : null}
          <Button size="lg" disabled={save.isPending} onClick={() => save.mutate(score)}>
            Send my answer
          </Button>
        </div>
      )}
    </section>
  )
}
