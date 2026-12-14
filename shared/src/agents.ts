import { apiFetch } from './http'

/** Whether the server has an AI model configured. Both apps hide the agents when it doesn't. */
export type AgentsStatus = { enabled: boolean; model: string | null }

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
