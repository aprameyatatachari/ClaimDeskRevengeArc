import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { AgentToolCall } from '@claimdesk/shared/agents'

import { claimKeys } from '@/features/claims/api'

import { sendAssistantMessage } from './api'
import { composeAnswers, splitQuestions } from './questions'

export type ChatEntry = {
  id: number
  role: 'user' | 'assistant'
  /** The assistant's text without its questions, or what the customer typed. */
  content: string
  toolCalls: AgentToolCall[]
  /** The assistant's questions, shown one at a time. */
  questions: string[]
  /** The customer's answers to the questions just before, in the same order. */
  answers: string[]
}

type Outgoing = { message: string; answers: string[] }

/** The fixed words the filing tool returns for the customer, such as the cashless message. */
function filingNote(toolCalls: AgentToolCall[]): string | null {
  const filed = toolCalls.find((call) => call.name === 'file_claim' && call.ok)
  const note = filed?.result.tell_the_customer
  return typeof note === 'string' ? note : null
}

/**
 * One chat with the filing assistant: the lines so far, and a way to send the next one.
 * When the assistant asks several questions, `submit` collects one answer at a time and sends
 * them together once the last is in.
 */
export function useAssistantChat() {
  const queryClient = useQueryClient()
  const nextId = useRef(0)
  const [entries, setEntries] = useState<ChatEntry[]>([])
  const [pendingAnswers, setPendingAnswers] = useState<string[]>([])
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [filedClaimId, setFiledClaimId] = useState<string | null>(null)
  const [filedNote, setFiledNote] = useState<string | null>(null)

  const append = (entry: Omit<ChatEntry, 'id'>) => {
    nextId.current += 1
    const id = nextId.current
    setEntries((current) => [...current, { ...entry, id }])
  }

  const send = useMutation({
    mutationFn: ({ message }: Outgoing) => sendAssistantMessage(conversationId, message),
    onMutate: ({ message, answers }) =>
      append({ role: 'user', content: message, toolCalls: [], questions: [], answers }),
    onSuccess: (reply) => {
      setConversationId(reply.conversation_id)
      const { intro, questions } = splitQuestions(reply.reply)
      append({
        role: 'assistant',
        content: intro,
        toolCalls: reply.tool_calls,
        questions,
        answers: [],
      })
      if (reply.filed_claim_id && !filedClaimId) {
        setFiledClaimId(reply.filed_claim_id)
        setFiledNote(filingNote(reply.tool_calls))
        void queryClient.invalidateQueries({ queryKey: claimKeys.all })
      }
    },
    // The message didn't reach the assistant: take it back out so it can be sent again.
    onError: () => setEntries((current) => current.slice(0, -1)),
  })

  const last = entries.at(-1)
  const openQuestions = last?.role === 'assistant' ? last.questions : []
  const currentQuestion = openQuestions[pendingAnswers.length] ?? null

  /** Send what the customer typed: an answer to the current question, or a free message. */
  const submit = (text: string, onError: () => void) => {
    if (!currentQuestion) {
      send.mutate({ message: text, answers: [] }, { onError })
      return
    }
    const answers = [...pendingAnswers, text]
    if (answers.length < openQuestions.length) {
      setPendingAnswers(answers)
      return
    }
    setPendingAnswers([])
    send.mutate(
      { message: composeAnswers(openQuestions, answers), answers },
      {
        onError: () => {
          setPendingAnswers(answers.slice(0, -1))
          onError()
        },
      },
    )
  }

  const startOver = () => {
    setEntries([])
    setPendingAnswers([])
    setConversationId(null)
    setFiledClaimId(null)
    setFiledNote(null)
    send.reset()
  }

  return {
    entries,
    pendingAnswers,
    currentQuestion,
    questionCount: openQuestions.length,
    filedClaimId,
    filedNote,
    send,
    submit,
    startOver,
  }
}
