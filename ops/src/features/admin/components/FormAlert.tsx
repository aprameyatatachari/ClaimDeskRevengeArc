type Props = { messages: string[] }

/** The reasons a form can't be saved yet, or the server's answer when saving failed. */
export function FormAlert({ messages }: Props) {
  if (messages.length === 0) return null
  return (
    <ul
      role="alert"
      className="border-alarm bg-alarm-soft text-alarm list-inside list-disc border p-3 text-sm"
    >
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  )
}
