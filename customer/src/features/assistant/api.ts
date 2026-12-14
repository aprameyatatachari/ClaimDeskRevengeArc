import type { AgentToolCall } from '@claimdesk/shared/agents'
import { apiFetch } from '@claimdesk/shared/http'

/** The assistant's answer to one message, the tools it used for it, and any claim it filed. */
export type AssistantReply = {
  conversation_id: string
  reply: string
  tool_calls: AgentToolCall[]
  filed_claim_id: string | null
}

/** Send a message. Leave `conversationId` null to start a new chat. */
export function sendAssistantMessage(
  conversationId: string | null,
  message: string,
): Promise<AssistantReply> {
  return apiFetch('/api/customer/assistant/messages', {
    method: 'POST',
    body: JSON.stringify({ conversation_id: conversationId, message }),
  })
}
