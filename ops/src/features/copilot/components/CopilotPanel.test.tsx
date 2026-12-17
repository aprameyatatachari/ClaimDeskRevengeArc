import { screen } from '@testing-library/react'

import { queueResponses, renderWithProviders } from '@/test/render'

import type { CopilotReview } from '../api'
import { CopilotPanel } from './CopilotPanel'

const ENABLED = { status: 200, body: { enabled: true, model: 'test-model' } }

function makeReview(overrides: Partial<CopilotReview> = {}): CopilotReview {
  return {
    conversation_id: 'conv-1',
    claim_id: 'CL-0115',
    recommendation: {
      decision: 'REQUEST_DOCUMENTS',
      status: 'DOCS_PENDING',
      approved_amount_inr: null,
      requested_documents: ['FIR'],
      reasons: ['Another claim on this policy is 2 days earlier.'],
      clause_refs: ['B2', 'R5'],
      customer_message: 'Please send the police report.',
      internal_note: '',
    },
    outcome: null,
    transcript: [
      { role: 'user', content: 'Review claim CL-0115 and tell me what to do.' },
      { role: 'assistant', content: 'Ask for the FIR before deciding (B2, R5).' },
    ],
    tool_calls: [{ name: 'check_flags', arguments: { claim_id: 'CL-0115' }, result: {}, ok: true }],
    updated_at: '2026-12-12T10:00:00',
    ...overrides,
  }
}

function renderPanel(onUse = vi.fn(), onDismiss = vi.fn()) {
  return renderWithProviders(
    <CopilotPanel
      claimId="CL-0115"
      status="MANUAL_REVIEW"
      isOutcomePending={false}
      onUse={onUse}
      onDismiss={onDismiss}
      onClaimChanged={vi.fn()}
    />,
  )
}

describe('CopilotPanel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('explains how to turn the copilot on when there is no key', async () => {
    queueResponses({ status: 200, body: { enabled: false, model: null } })
    renderPanel()

    expect(await screen.findByText(/reviewer copilot is off/i)).toBeInTheDocument()
  })

  it('starts a review with the optional note', async () => {
    const fetchMock = queueResponses(
      ENABLED,
      { status: 200, body: null },
      { status: 200, body: makeReview() },
    )
    const { user } = renderPanel()

    await user.click(await screen.findByText('Point it at something'))
    await user.type(screen.getByLabelText(/anything to focus on/i), 'Check the dates')
    await user.click(screen.getByRole('button', { name: 'Review CL-0115' }))

    expect(await screen.findByText('Ask for the FIR before deciding (B2, R5).')).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls[2]
    expect(url).toBe('/api/ops/claims/CL-0115/copilot')
    expect(JSON.parse(init.body as string)).toEqual({ instruction: 'Check the dates' })
  })

  it('shows the recommendation, its clauses and the tool log', async () => {
    queueResponses(ENABLED, { status: 200, body: makeReview() })
    renderPanel()

    expect(await screen.findByText('DOCS_PENDING')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Rule clauses' })).toHaveTextContent('B2R5')
    expect(screen.getByText('Please send the police report.')).toBeInTheDocument()
    expect(screen.getByText(/1 tool call/)).toBeInTheDocument()
  })

  it('hands the recommendation to the page when the reviewer uses it', async () => {
    queueResponses(ENABLED, { status: 200, body: makeReview() })
    const onUse = vi.fn()
    const { user } = renderPanel(onUse)

    await user.click(await screen.findByRole('button', { name: 'Use in the action panel' }))

    expect(onUse).toHaveBeenCalledWith('conv-1', makeReview().recommendation)
  })

  it('shows what the reviewer did instead of the buttons once decided', async () => {
    queueResponses(ENABLED, { status: 200, body: makeReview({ outcome: 'dismissed' }) })
    renderPanel()

    expect(await screen.findByText('You dismissed this recommendation.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dismiss' })).not.toBeInTheDocument()
  })
})
