import { apiFetch } from './http'

/** Which AI features the server has a model for. Both apps hide the agents when it has none. */
export type AgentsStatus = {
  enabled: boolean
  model: string | null
  /** Whether the server can read a photo or PDF of a garage's quote. */
  reads_quotes: boolean
}

/** One tool call an agent made: what it asked for, what came back, and whether it worked. */
export type AgentToolCall = {
  name: string
  arguments: Record<string, unknown>
  result: Record<string, unknown>
  ok: boolean
}

/** A line of the conversation as people see it: no system prompts, no raw tool traffic. */
export type TranscriptLine = { role: 'user' | 'assistant'; content: string }

export const agentsStatusKey = ['agents-status'] as const

export function fetchAgentsStatus(): Promise<AgentsStatus> {
  return apiFetch('/api/agents/status')
}
