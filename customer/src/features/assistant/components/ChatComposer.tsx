import { useState } from 'react'
import { LoaderCircle, Send } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import { Label } from '@/shared/ui/label'
import { Textarea } from '@/shared/ui/textarea'

type Props = {
  draft: string
  onDraftChange: (text: string) => void
  isSending: boolean
  onSend: (message: string) => void
  /** Which question the box answers, when the assistant asked several. */
  question?: string | null
}

/** Where the customer types. Enter sends; Shift+Enter starts a new line. */
export function ChatComposer({ draft, onDraftChange, isSending, onSend, question }: Props) {
  const [isComposing, setIsComposing] = useState(false)
  const send = () => {
    if (isSending || !draft.trim()) return
    onSend(draft.trim())
  }
  return (
    <div className="border-ink bg-paper sticky bottom-0 border-t py-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
      {question ? (
        <p aria-hidden="true" className="text-graphite mb-1.5 text-xs font-semibold">
          {question}
        </p>
      ) : null}
      <div className="flex items-end gap-2">
        <Label htmlFor="assistant-message" className="sr-only">
          {question ?? 'Your message'}
        </Label>
        <Textarea
          id="assistant-message"
          rows={2}
          maxLength={2000}
          placeholder={question ? 'Your answer…' : 'Tell us what happened…'}
          className="min-h-12 flex-1 text-base"
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onCompositionStart={() => setIsComposing(true)}
          onCompositionEnd={() => setIsComposing(false)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !isComposing) {
              event.preventDefault()
              send()
            }
          }}
        />
        <Button
          className="h-12 px-5 text-base"
          disabled={isSending || !draft.trim()}
          onClick={send}
        >
          {isSending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Send aria-hidden="true" />
          )}
          {question ? 'Next' : 'Send'}
        </Button>
      </div>
    </div>
  )
}
