import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { documentLabel, formatInr } from '@claimdesk/shared/format'
import { LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Textarea } from '@/shared/ui/textarea'

import { actionProblems, EMPTY_FORM, toOpsUpdate, type ActionForm } from '../action-form'
import { ESCALATION_TAGS } from '../escalation-tags'
import { opsClaimKey, updateOpsClaim } from '../api'
import { insertTemplate, messageTemplates } from '../message-templates'
import type { OpsClaim } from '../types'

const NO_CHANGE = 'none'
const ALL_DOCUMENTS = ['RC', 'DRIVING_LICENCE', 'REPAIR_ESTIMATE', 'PHOTOS', 'FIR', 'BOTH_KEYS']

type Props = {
  claim: OpsClaim
  /** A form filled in ahead of time, for example from the copilot's recommendation. */
  initialForm?: ActionForm
  /** Called with what was saved, before the panel resets. */
  onSaved?: (saved: ActionForm) => void
}

/** Change status, approve an amount, ask for documents, message the customer or note internally. */
export function ActionPanel({ claim, initialForm, onSaved }: Props) {
  const [form, setForm] = useState<ActionForm>(initialForm ?? EMPTY_FORM)
  const [showProblems, setShowProblems] = useState(false)
  const queryClient = useQueryClient()
  const update = (changes: Partial<ActionForm>) =>
    setForm((current) => ({ ...current, ...changes }))
  const problems = actionProblems(form, {
    estimateInr: claim.estimated_payable_inr,
    idvInr: claim.policy.idv_inr,
  })

  const save = useMutation({
    mutationFn: () => updateOpsClaim(claim.claim_id, toOpsUpdate(form)),
    onSuccess: (updated) => {
      onSaved?.(form)
      queryClient.setQueryData(opsClaimKey(claim.claim_id), updated)
      void queryClient.invalidateQueries({ queryKey: ['queue'] })
      setForm(EMPTY_FORM)
      setShowProblems(false)
      toast.success(form.status ? `${claim.claim_id} moved to ${updated.status}` : 'Saved')
    },
  })

  const submit = () => {
    if (problems.length > 0) return setShowProblems(true)
    save.mutate()
  }

  const transitions = claim.allowed_transitions
  const templates = messageTemplates(claim, form)
  return (
    <section aria-labelledby="action-title" className="staff-panel">
      <h2 id="action-title" className="staff-panel-title">
        Take action
      </h2>
      <div className="space-y-4 p-4">
        <div className="space-y-1.5">
          <Label htmlFor="new-status">Move to</Label>
          {transitions.length === 0 ? (
            <p className="text-graphite text-sm">
              {claim.status === 'CUSTOMER_CONFIRMATION_PENDING'
                ? 'The customer is choosing between claiming and keeping their NCB. You can message them.'
                : `${claim.status} is final. You can still add a note.`}
            </p>
          ) : (
            <Select
              value={form.status || NO_CHANGE}
              onValueChange={(value) => update({ status: value === NO_CHANGE ? '' : value })}
            >
              <SelectTrigger id="new-status" className="border-ink h-9 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CHANGE}>Keep {claim.status}</SelectItem>
                {transitions.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {claim.can_decide ? null : (
          <p className="bg-paper-2 text-graphite rounded-md p-3 text-xs">
            Decisions and amounts need senior ops: move it to SENIOR_REVIEW with a tag.
          </p>
        )}

        {form.status === 'SENIOR_REVIEW' ? (
          <div className="space-y-1.5">
            <Label htmlFor="escalation-tag">Why senior review (required)</Label>
            <Select
              value={form.escalationTag}
              onValueChange={(value) => update({ escalationTag: value })}
            >
              <SelectTrigger id="escalation-tag" className="border-ink h-9 w-full">
                <SelectValue placeholder="Choose a tag" />
              </SelectTrigger>
              <SelectContent>
                {ESCALATION_TAGS.map((tag) => (
                  <SelectItem key={tag.value} value={tag.value}>
                    {tag.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {form.status === 'APPROVED' ? (
          <div className="space-y-1.5">
            <Label htmlFor="amount">Approved amount (₹)</Label>
            <Input
              id="amount"
              inputMode="numeric"
              className="tabular border-ink h-9"
              placeholder={String(claim.estimated_payable_inr)}
              value={form.approvedAmount}
              onChange={(event) =>
                update({ approvedAmount: event.target.value.replace(/[^\d.]/g, '') })
              }
            />
            <p className="text-graphite text-xs">
              Engine estimate {formatInr(claim.estimated_payable_inr)} · IDV{' '}
              {formatInr(claim.policy.idv_inr)}
            </p>
          </div>
        ) : null}

        {form.status === 'DOCS_PENDING' ? (
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-semibold">Documents to request</legend>
            {ALL_DOCUMENTS.map((doc) => (
              <Label
                key={doc}
                htmlFor={`req-${doc}`}
                className="flex items-center gap-2 font-normal"
              >
                <Checkbox
                  id={`req-${doc}`}
                  checked={form.requestedDocuments.includes(doc)}
                  onCheckedChange={(checked) =>
                    update({
                      requestedDocuments:
                        checked === true
                          ? [...form.requestedDocuments, doc]
                          : form.requestedDocuments.filter((d) => d !== doc),
                    })
                  }
                />
                {documentLabel(doc)}
              </Label>
            ))}
          </fieldset>
        ) : null}

        <div className="audience" data-audience="customer">
          <p className="audience-label">Goes to the customer</p>
          <div className="space-y-1.5">
            <Label htmlFor="public-message">
              {form.status === 'REJECTED'
                ? 'Reason for the customer (required)'
                : 'Message to the customer'}
            </Label>
            {templates.length > 0 ? (
              <div role="group" aria-label="Ready-made messages" className="message-templates">
                {templates.map((template) => (
                  <Button
                    key={template.id}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      update({
                        publicMessage: insertTemplate(form.publicMessage, template, templates),
                      })
                    }
                  >
                    {template.title}
                  </Button>
                ))}
              </div>
            ) : null}
            <Textarea
              id="public-message"
              rows={3}
              value={form.publicMessage}
              onChange={(event) => update({ publicMessage: event.target.value })}
            />
          </div>
          {form.publicMessage || form.requestedDocuments.length || form.status ? (
            <section aria-label="Customer preview" className="staff-public p-4">
              <h3 className="text-sm font-semibold">Customer preview</h3>
              <p className="text-graphite my-2 text-xs">Draft · {claim.claim_id}</p>
              {form.status === 'DOCS_PENDING' && form.requestedDocuments.length > 0 ? (
                <p className="text-sm font-semibold">
                  Requested documents · {form.requestedDocuments.map(documentLabel).join(', ')}
                </p>
              ) : null}
              <p className="break-words whitespace-pre-wrap">{form.publicMessage}</p>
            </section>
          ) : null}
        </div>
        <div className="audience" data-audience="internal">
          <p className="audience-label">Stays on the desk</p>
          <div className="space-y-1.5">
            <Label htmlFor="internal-note">
              Internal note <span className="text-graphite font-normal">· ops only</span>
            </Label>
            <Textarea
              id="internal-note"
              rows={2}
              value={form.internalNote}
              onChange={(event) => update({ internalNote: event.target.value })}
            />
          </div>
        </div>

        {showProblems && problems.length > 0 ? (
          <ul
            role="alert"
            className="border-alarm bg-alarm-soft text-alarm list-inside list-disc rounded-md border p-3 text-sm"
          >
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
        {save.isError ? (
          <p
            role="alert"
            className="border-alarm bg-alarm-soft text-alarm rounded-md border p-3 text-sm"
          >
            {save.error.message}
          </p>
        ) : null}
        <Button className="h-10 w-full" disabled={save.isPending} onClick={submit}>
          {save.isPending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {form.status ? `Move to ${form.status}` : 'Save'}
        </Button>
      </div>
    </section>
  )
}
