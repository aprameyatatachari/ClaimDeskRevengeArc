import type { AgentToolCall, TranscriptLine } from '@claimdesk/shared/agents'
import type { ClaimStatus } from '@claimdesk/shared/api-types'
import { apiFetch } from '@claimdesk/shared/http'

/** What the copilot proposes. A person applies, edits or dismisses it. */
export type Recommendation = {
  decision: 'APPROVE' | 'REJECT' | 'REQUEST_DOCUMENTS' | 'ESCALATE_TO_SENIOR' | 'RETURN_TO_MANUAL'
  status: ClaimStatus
  approved_amount_inr: number | null
  requested_documents: string[]
  reasons: string[]
  clause_refs: string[]
  customer_message: string
  internal_note: string
}

export type ReviewOutcome = 'applied' | 'edited' | 'dismissed'

export type CopilotReview = {
  conversation_id: string
  claim_id: string
  recommendation: Recommendation | null
  outcome: ReviewOutcome | null
  transcript: TranscriptLine[]
  tool_calls: AgentToolCall[]
  updated_at: string
}

export const copilotKey = (claimId: string) => ['copilot', claimId] as const

const claimPath = (claimId: string) => `/api/ops/claims/${encodeURIComponent(claimId)}/copilot`
const reviewPath = (conversationId: string) =>
  `/api/ops/copilot/${encodeURIComponent(conversationId)}`

export function fetchLatestReview(claimId: string): Promise<CopilotReview | null> {
  return apiFetch(claimPath(claimId))
}

export function startReview(claimId: string, instruction: string): Promise<CopilotReview> {
  return apiFetch(claimPath(claimId), {
    method: 'POST',
    body: JSON.stringify({ instruction: instruction.trim() || null }),
  })
}

export function askFollowUp(conversationId: string, message: string): Promise<CopilotReview> {
  return apiFetch(`${reviewPath(conversationId)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  })
}

export function recordOutcome(
  conversationId: string,
  outcome: ReviewOutcome,
): Promise<CopilotReview> {
  return apiFetch(`${reviewPath(conversationId)}/outcome`, {
    method: 'POST',
    body: JSON.stringify({ outcome }),
  })
}
