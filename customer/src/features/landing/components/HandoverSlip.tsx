import { useState } from 'react'

import { StatusMarker } from '@claimdesk/shared/desk/StatusMarker'
import { customerStatusTone } from '@claimdesk/shared/status-tone'

import { useArrival } from '@/shared/lib/motion'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Label } from '@/shared/ui/label'

import { HANDOFF_EXAMPLES } from '../handoff-examples'

/** The next-action examples as a handover slip: status, who has it and what happens next. */
export function HandoverSlip() {
  const [exampleId, setExampleId] = useState(HANDOFF_EXAMPLES[0].id)
  const example = HANDOFF_EXAMPLES.find((item) => item.id === exampleId) ?? HANDOFF_EXAMPLES[0]
  const instruction = useArrival<HTMLParagraphElement>(example.id, {
    y: 4,
    fromOpacity: 0.65,
    durationMs: 160,
    ease: 'power2.out',
  })

  return (
    <div className="handoff-grid">
      <RadioGroup
        value={exampleId}
        onValueChange={setExampleId}
        aria-label="Example claim stage"
        className="handoff-options"
      >
        {HANDOFF_EXAMPLES.map((item) => (
          <Label key={item.id} htmlFor={`handoff-${item.id}`} className="handoff-option">
            <RadioGroupItem id={`handoff-${item.id}`} value={item.id} />
            {item.label}
          </Label>
        ))}
      </RadioGroup>

      <article className="slip" aria-live="polite" aria-label="Handover slip">
        <div className="slip-head">
          <span>Example claim</span>
          <span className="tabular">CL-EXAMPLE</span>
        </div>
        <dl className="slip-fields">
          <div>
            <dt>Status</dt>
            <dd>
              <StatusMarker tone={customerStatusTone(example.status)} label={example.statusLabel} />
            </dd>
          </div>
          <div>
            <dt>Next move</dt>
            <dd className="slip-owner" data-yours={example.isCustomerTurn || undefined}>
              {example.owner}
            </dd>
          </div>
        </dl>
        <p ref={instruction} className="slip-instruction">
          {example.instruction}
        </p>
        <p className="slip-foot">
          {example.isCustomerTurn
            ? 'Your claim page puts this action first, with the date it’s due.'
            : 'Nothing for you to do. Your claim page says who has it and when to expect news.'}
        </p>
      </article>
    </div>
  )
}
