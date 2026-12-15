/**
 * The assistant asks everything it needs in one reply, one question per line starting "Q:".
 * The page shows those questions one at a time and sends the answers back in one message, so
 * the conversation costs one model call per round instead of one per question.
 */

/** "Q: …", tolerating "Q1:", "q." and "Q)" as models sometimes write them. */
const QUESTION_LINE = /^\s*q\d*\s*[:.)]\s*(.+?)\s*$/i

export type AssistantReply = { intro: string; questions: string[] }

/** Split a reply into its text and its questions. A reply with no "Q:" lines has none. */
export function splitQuestions(reply: string): AssistantReply {
  const intro: string[] = []
  const questions: string[] = []
  for (const line of reply.split('\n')) {
    const question = QUESTION_LINE.exec(line)?.[1]
    if (question) questions.push(question)
    else intro.push(line)
  }
  return { intro: intro.join('\n').trim(), questions }
}

/**
 * The answers as one message, numbered in the questions' order. A single answer goes as it is:
 * the assistant knows what it just asked.
 */
export function composeAnswers(questions: string[], answers: string[]): string {
  if (questions.length === 1) return answers[0] ?? ''
  return questions
    .map((question, index) => `${index + 1}. ${question}\nAnswer: ${answers[index] ?? ''}`)
    .join('\n\n')
}
