import type { ClaimType } from '@claimdesk/shared/api-types'
import { CLAIM_TYPE_LABELS, documentLabel } from '@claimdesk/shared/format'
import { Car, CloudRain, KeyRound, PanelTop, type LucideIcon } from 'lucide-react'

import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { RadioGroup, RadioGroupItem } from '@/shared/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'
import { Textarea } from '@/shared/ui/textarea'

import { CAUSES, DEFAULT_CAUSE, type ClaimDraft } from '../draft'
import { YesNoField } from './YesNoField'

const TYPE_ICONS: Record<ClaimType, LucideIcon> = {
  accident: Car,
  theft: KeyRound,
  flood: CloudRain,
  glass: PanelTop,
}
const TYPES: ClaimType[] = ['accident', 'theft', 'flood', 'glass']

type Props = {
  draft: ClaimDraft
  update: (changes: Partial<ClaimDraft>) => void
  requiredDocuments: Record<string, string[]> | undefined
  today: string
}

export function WhatHappenedStep({ draft, update, requiredDocuments, today }: Props) {
  const cause = CAUSES.find((option) => option.value === draft.cause)
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="text-lg font-semibold">What happened to your car?</legend>
        <RadioGroup
          className="mt-3 grid gap-2 sm:grid-cols-2"
          value={draft.claimType ?? ''}
          onValueChange={(value) => {
            const claimType = value as ClaimType
            update({ claimType, cause: draft.cause || DEFAULT_CAUSE[claimType] })
          }}
        >
          {TYPES.map((type) => {
            const Icon = TYPE_ICONS[type]
            return (
              <Label
                key={type}
                htmlFor={`type-${type}`}
                className="border-hairline bg-field has-[[data-state=checked]]:border-ink has-[[data-state=checked]]:bg-paper-2 flex cursor-pointer items-start gap-3 rounded-md border p-4"
              >
                <RadioGroupItem id={`type-${type}`} value={type} className="mt-1" />
                <span className="flex-1">
                  <span className="flex items-center gap-2 text-base font-semibold">
                    <Icon aria-hidden="true" className="size-5" />
                    {CLAIM_TYPE_LABELS[type]}
                  </span>
                  <span className="text-graphite mt-1 block text-xs font-normal">
                    You'll need: {(requiredDocuments?.[type] ?? []).map(documentLabel).join(', ')}
                  </span>
                </span>
              </Label>
            )
          })}
        </RadioGroup>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="incident-date">When did it happen?</FieldLabel>
          <Input
            id="incident-date"
            type="date"
            max={today}
            value={draft.incidentDate}
            onChange={(event) => update({ incidentDate: event.target.value })}
            className="h-11"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="cause">What caused it?</FieldLabel>
          <Select value={draft.cause} onValueChange={(value) => update({ cause: value })}>
            <SelectTrigger id="cause" className="h-11 w-full">
              <SelectValue placeholder="Choose a cause" />
            </SelectTrigger>
            <SelectContent>
              {CAUSES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {cause && !cause.covered ? (
            <FieldDescription className="text-ink bg-amber/25 rounded-md p-2">
              Own-damage policies don't cover breakdowns or wear and tear. You can still file, and a
              person will look at it, but it's likely to be declined.
            </FieldDescription>
          ) : null}
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor="description">Tell us in a sentence or two (optional)</FieldLabel>
        <Textarea
          id="description"
          rows={3}
          maxLength={2000}
          placeholder="Rear-ended at a signal on MG Road. Bumper and tail lamp broken."
          value={draft.description}
          onChange={(event) => update({ description: event.target.value })}
        />
      </Field>

      <div>
        <h3 className="text-lg font-semibold">About the driver and the car</h3>
        <p className="text-graphite text-sm">
          Answer honestly. These decide whether the policy applies, and we check them.
        </p>
        <YesNoField
          question="Did the driver have a valid driving licence?"
          value={draft.hadValidLicence}
          onChange={(value) => update({ hadValidLicence: value })}
        />
        <YesNoField
          question="Was alcohol involved?"
          value={draft.alcoholInvolved}
          onChange={(value) => update({ alcoholInvolved: value })}
        />
        <YesNoField
          question="Was the car being used for paid rides or deliveries?"
          value={draft.commercialUse}
          onChange={(value) => update({ commercialUse: value })}
        />
      </div>
    </div>
  )
}
