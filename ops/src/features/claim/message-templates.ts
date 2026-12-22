import { formatDate, formatInr } from '@claimdesk/shared/format'

import type { OpsClaim } from './types'

/** A message ready to send or edit. `title` is what ops sees; only `text` reaches the customer. */
export type MessageTemplate = { id: string; title: string; text: string }

/** Where a customer gets a document they are often missing. */
const DOCUMENT_HELP: Record<string, string> = {
  FIR: 'You can get the FIR copy from the police station where you reported it, or from your state police website.',
  REPAIR_ESTIMATE:
    'Any garage can write the repair estimate. Ask for each part and job with its price.',
  PHOTOS: 'For the photos, take one close-up of each damaged part and one of the whole car.',
  BOTH_KEYS: 'Please keep both keys with you until we arrange to collect them.',
  RC: 'A clear photo of your registration certificate, or the copy in DigiLocker, is enough.',
  DRIVING_LICENCE: 'A clear photo of the driver’s licence, or the copy in DigiLocker, is enough.',
}

const CAUSE_NAMES: Record<string, string> = {
  mechanical_breakdown: 'a mechanical breakdown',
  electrical_breakdown: 'an electrical breakdown',
  wear_and_tear: 'wear and tear',
}

/** The policy exclusions the customer's own declarations point to, in plain words. */
function excludedReasons({ declarations }: OpsClaim): string[] {
  return [
    declarations.driver_had_valid_licence ? null : 'the driver didn’t have a valid licence',
    declarations.alcohol_involved ? 'alcohol or drugs were involved' : null,
    declarations.commercial_use ? 'the car was being used commercially' : null,
    declarations.cause in CAUSE_NAMES ? `the cause was ${CAUSE_NAMES[declarations.cause]}` : null,
  ].filter((reason): reason is string => reason !== null)
}

function rejectionTemplates(claim: OpsClaim): MessageTemplate[] {
  const { start_date, end_date } = claim.policy
  if (claim.matched_rule === 'R1')
    return [
      {
        id: 'reject-inactive',
        title: 'Policy not in force',
        text: `Your policy ran from ${formatDate(start_date)} to ${formatDate(end_date)}, and the incident was on ${formatDate(claim.incident_date)}. We can only pay for damage that happens while the policy is in force.`,
      },
    ]
  const reasons = excludedReasons(claim)
  if (reasons.length === 0) return []
  return [
    {
      id: 'reject-exclusion',
      title: 'Not covered by the policy',
      text: `Your claim form says ${reasons.join(' and ')}. Your policy doesn’t cover damage in that situation.`,
    },
  ]
}

function documentTemplates(requested: string[]): MessageTemplate[] {
  const help = requested.flatMap((document) => DOCUMENT_HELP[document] ?? [])
  if (help.length === 0) return []
  return [
    {
      id: 'documents-help',
      title: 'How to get the documents',
      text: `${help.join(' ')} You can add them on your claim page.`,
    },
  ]
}

function approvalTemplates(claim: OpsClaim): MessageTemplate[] {
  const { payout } = claim.decision
  const depreciation = payout.gross_estimate_inr - payout.after_depreciation_inr
  if (payout.method === 'theft' || payout.gross_estimate_inr === 0) return []
  const less = [
    depreciation > 0 ? `${formatInr(depreciation)} for wear on the parts replaced` : null,
    `the ${formatInr(payout.deductible_inr)} deductible`,
  ].filter(Boolean)
  return [
    {
      id: 'approve-explained',
      title: 'Why it’s less than the quote',
      text: `The quote was ${formatInr(payout.gross_estimate_inr)}. We took off ${less.join(' and ')}. Your claim page shows every line.`,
    },
  ]
}

/** Messages for a claim still being checked, by what sent it to a person. */
const REVIEW_TEMPLATES: Record<string, MessageTemplate> = {
  EARLY_CLAIM: {
    id: 'early-claim',
    title: 'Ask for dated photos',
    text: 'To finish checking your claim we need to confirm when the damage happened. If you have photos from that day, please add them on your claim page without editing or cropping them.',
  },
  LATE_INTIMATION: {
    id: 'late-intimation',
    title: 'Reported some days later',
    text: 'Your claim reached us more than a week after the incident, so it takes us a little longer to check. If you have photos or a repair bill from around that day, adding them on your claim page will help.',
  },
  DUPLICATE_SUSPECTED: {
    id: 'duplicate',
    title: 'Two claims, close dates',
    text: 'You have another claim from around the same date, and we’re checking which damage belongs to which. If both are for the same incident, you can withdraw one of them on its claim page.',
  },
  TOTAL_LOSS_CANDIDATE: {
    id: 'total-loss',
    title: 'Repair cost near the car’s value',
    text: 'The repair would cost close to what your car is insured for, so a senior colleague is checking whether repairing it is the right option. Please don’t let the garage start work until you hear from us.',
  },
  HIGH_VALUE: {
    id: 'high-value',
    title: 'Large claim, second check',
    text: 'Because of the size of the repair, a senior colleague checks your claim before we decide. You don’t need to do anything.',
  },
}

const THEFT_TEMPLATE: MessageTemplate = {
  id: 'theft',
  title: 'Waiting on the police',
  text: 'We’re sorry about your car. We can settle once the police confirm it hasn’t been found. When you get their final report, please keep it safe, and tell the police straight away if the car turns up.',
}

const STILL_CHECKING: MessageTemplate = {
  id: 'still-checking',
  title: 'Still checking',
  text: 'We’re still checking your claim and haven’t forgotten it. You don’t need to do anything, and we’ll message you as soon as it’s decided.',
}

const GARAGE_QUOTE: MessageTemplate = {
  id: 'garage-quote',
  title: 'Waiting for the garage',
  text: 'We’re waiting for the garage to send us its quote. You don’t need to send an estimate yourself.',
}

/**
 * Messages that fit this claim and the move being made, with its own dates and amounts filled
 * in. Wording for an open claim never says it may be refused or why it was singled out.
 */
export function messageTemplates(
  claim: OpsClaim,
  move: { status: string; requestedDocuments: string[] },
): MessageTemplate[] {
  if (move.status === 'REJECTED') return rejectionTemplates(claim)
  if (move.status === 'DOCS_PENDING') return documentTemplates(move.requestedDocuments)
  if (move.status === 'APPROVED') return approvalTemplates(claim)
  if (move.status === 'SETTLED' || claim.allowed_transitions.length === 0) return []
  if (claim.status === 'AWAITING_GARAGE_QUOTE') return [GARAGE_QUOTE]
  if (claim.status === 'DOCS_PENDING') return documentTemplates(claim.documents.missing)
  return [
    ...(claim.claim_type === 'theft' ? [THEFT_TEMPLATE] : []),
    ...claim.flags.flatMap((flag) => REVIEW_TEMPLATES[flag] ?? []),
    STILL_CHECKING,
  ]
}

/** Put a template into the message box: it replaces an untouched template, never typed words. */
export function insertTemplate(
  message: string,
  template: MessageTemplate,
  offered: MessageTemplate[],
): string {
  const typed = message.trim()
  if (!typed || offered.some((other) => other.text === typed)) return template.text
  return typed.includes(template.text) ? message : `${typed}\n\n${template.text}`
}
