import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { AgentToolCall } from '@claimdesk/shared/agents'

import { claimKeys } from '@/features/claims/api'

import { sendAssistantMessage } from './api'

export type ChatEntry = {
  id: number
  role: 'user' | 'assistant'
  content: string
  toolCalls: AgentToolCall[]
}

/** One chat with the filing assistant: the lines so far, and a way to send the next one. */
export function useAssistantChat() {
  const queryClient = useQueryClient()
  const nextId = useRef(0)
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [filedClaimId, setFiledClaimId] = useState<string | null>(null)

  const append = (entry: Omit<ChatEntry, 'id'>) => {
    nextId.current += 1
    const id = nextId.current
    setEntries((current) => [...current, { ...entry, id }])
  }

  const send = useMutation({
    mutationFn: (message: string) => sendAssistantMessage(conversationId, message),
    onMutate: (message) => append({ role: 'user', content: message, toolCalls: [] }),
    onSuccess: (reply) => {
      setConversationId(reply.conversation_id)
      append({ role: 'assistant', content: reply.reply, toolCalls: reply.tool_calls })
      if (reply.filed_claim_id && !filedClaimId) {
        setFiledClaimId(reply.filed_claim_id)
        void queryClient.invalidateQueries({ queryKey: claimKeys.all })
      }
    },
    // The message didn't reach the assistant: take it back out so it can be sent again.
    onError: () => setEntries((current) => current.slice(0, -1)),
  })

  const startOver = () => {
    setEntries([])
    setConversationId(null)
    setFiledClaimId(null)
    send.reset()
  }

  return { entries, filedClaimId, send, startOver }
}
