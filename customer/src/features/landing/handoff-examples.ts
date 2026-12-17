import type { CustomerStatusKey } from '@claimdesk/shared/status-tone'

/** One example of where a claim can stand, as the claim page shows it. */
export type HandoffExample = {
  id: string
  /** The control's label. */
  label: string
  status: CustomerStatusKey
  statusLabel: string
  /** Who moves the claim forward next. */
  owner: string
  /** Whether the customer can do something now. */
  isCustomerTurn: boolean
  instruction: string
}

/**
 * The next-action examples, one per kind of owner the claim page shows. Waiting for a
 * partner garage's quotation is its own case: the customer has nothing to do.
 */
export const HANDOFF_EXAMPLES: HandoffExample[] = [
  {
    id: 'documents',
    label: 'Documents needed',
    status: 'needs_documents',
    statusLabel: 'Documents needed',
    owner: 'You',
    isCustomerTurn: true,
    instruction:
      'Add your driving licence. We tell you exactly what is missing and the date we need it by.',
  },
  {
    id: 'garage',
    label: 'Garage quote',
    status: 'with_garage',
    statusLabel: 'With the garage',
    owner: 'Partner garage',
    isCustomerTurn: false,
    instruction:
      'The partner garage sends its quotation to us. Your payout is confirmed once we have it. Nothing to do meanwhile.',
  },
  {
    id: 'review',
    label: 'In review',
    status: 'under_review',
    statusLabel: 'Under review',
    owner: 'Claims team',
    isCustomerTurn: false,
    instruction:
      'A claims handler is checking the photos. You see who has the claim and when to expect an answer.',
  },
  {
    id: 'settled',
    label: 'Paid',
    status: 'settled',
    statusLabel: 'Settled',
    owner: 'Nobody. It’s done',
    isCustomerTurn: false,
    instruction:
      'Paid to the garage. You get the final amount, and a message, the moment it is paid.',
  },
]
