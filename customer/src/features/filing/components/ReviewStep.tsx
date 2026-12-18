import type { Garage } from '@claimdesk/shared/api-types'
import { CLAIM_TYPE_LABELS, documentLabel, formatDate } from '@claimdesk/shared/format'

import { CAUSES, type ClaimDraft, type StepId } from '../draft'

type Props = {
  draft: ClaimDraft
  garage: Garage | undefined
  /** A partner garage sends the quotation, so there's no estimate to review. */
  cashless: boolean
  required: string[]
  photoCount: number
  onEdit: (step: StepId) => void
}

function Row({
  label,
  value,
  step,
  onEdit,
}: {
  label: string
  value: string
  step: StepId
  onEdit: (step: StepId) => void
}) {
  return (
    <div className="grid grid-cols-[8rem_1fr_auto] items-baseline gap-3 py-3">
      <dt className="text-graphite text-sm">{label}</dt>
      <dd className="font-semibold">{value}</dd>
      <button
        type="button"
        className="text-link text-sm"
        onClick={() => onEdit(step)}
        aria-label={`Change ${label.toLowerCase()}`}
      >
        Change
      </button>
    </div>
  )
}

/** One last look before sending. Every line links back to its step. */
export function ReviewStep({ draft, garage, cashless, required, photoCount, onEdit }: Props) {
  const have = new Set([...draft.documents, ...(photoCount > 0 ? ['PHOTOS'] : [])])
  const missing = required.filter((doc) => !have.has(doc))
  const cause = CAUSES.find((option) => option.value === draft.cause)?.label ?? draft.cause
  return (
    <div className="space-y-6">
      <dl className="divide-hairline border-ink divide-y border-y">
        <Row
          label="What happened"
          value={draft.claimType ? CLAIM_TYPE_LABELS[draft.claimType] : '—'}
          step="what"
          onEdit={onEdit}
        />
        <Row label="When" value={formatDate(draft.incidentDate)} step="what" onEdit={onEdit} />
        <Row label="Cause" value={cause} step="what" onEdit={onEdit} />
        {draft.claimType === 'theft' ? null : (
          <Row
            label="Garage"
            value={garage ? `${garage.name}, ${garage.city}` : 'None chosen'}
            step="garage"
            onEdit={onEdit}
          />
        )}
        <Row
          label="Photos"
          value={photoCount ? `${photoCount} attached` : 'None yet'}
          step="documents"
          onEdit={onEdit}
        />
      </dl>
      {cashless && garage ? (
        <p className="bg-sky rounded-md p-4 text-sm">
          <span className="font-semibold">Cashless repair.</span> {garage.name} sends its quotation
          to us and we settle the bill with them directly. You don’t need a repair estimate.
        </p>
      ) : null}
      {missing.length > 0 ? (
        <div className="border-amber bg-amber/20 rounded-md border p-4">
          <p className="font-semibold">Still to send after filing</p>
          <ul className="mt-1 list-inside list-disc text-sm">
            {missing.map((doc) => (
              <li key={doc}>{documentLabel(doc)}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm">
            Your claim waits for these. We'll remind you, and close it if nothing arrives in 15
            days.
          </p>
        </div>
      ) : (
        <p className="bg-mint text-mint-ink rounded-md p-4 font-semibold">
          Everything we need is here.
        </p>
      )}
      <p className="text-graphite text-sm">
        By sending, you confirm what you've told us is true. False claims can void your policy.
      </p>
    </div>
  )
}
