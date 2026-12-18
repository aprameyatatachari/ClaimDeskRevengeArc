import type { CSSProperties } from 'react'
import type { AgentToolCall } from '@claimdesk/shared/agents'
import { Check, X } from 'lucide-react'

const ARGUMENT_PREVIEW_LENGTH = 60

function argumentPreview(call: AgentToolCall): string {
  const text = Object.entries(call.arguments)
    .filter(([key]) => !['reasons', 'customer_message', 'internal_note'].includes(key))
    .map(([key, value]) => `${key}=${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(' ')
  return text.length > ARGUMENT_PREVIEW_LENGTH ? `${text.slice(0, ARGUMENT_PREVIEW_LENGTH)}…` : text
}

/** Every tool the copilot called, in order, with what it got back. Collapsed by default. */
export function ToolCallLog({ calls }: { calls: AgentToolCall[] }) {
  if (calls.length === 0) return <p className="text-graphite text-xs">No tools were called.</p>
  return (
    <details className="group">
      <summary className="cursor-pointer text-xs font-semibold underline-offset-4 hover:underline">
        {calls.length} tool call{calls.length === 1 ? '' : 's'}: what the copilot looked at
      </summary>
      <ol className="tool-trace divide-hairline border-hairline mt-2 divide-y border-y text-xs">
        {calls.map((call, index) => (
          // Calls repeat by name and never reorder, so the position is their identity.
          <li
            key={`${index}-${call.name}`}
            className="py-1.5"
            style={{ '--step': index } as CSSProperties}
          >
            <details>
              <summary className="flex cursor-pointer items-baseline gap-2">
                {call.ok ? (
                  <Check aria-label="worked" className="size-3.5 shrink-0 self-center" />
                ) : (
                  <X aria-label="refused" className="text-alarm size-3.5 shrink-0 self-center" />
                )}
                <span className="font-mono font-semibold">{call.name}</span>
                <span className="text-graphite truncate font-mono">{argumentPreview(call)}</span>
              </summary>
              <pre className="bg-paper-2 mt-1.5 max-h-56 overflow-auto p-2 font-mono text-[0.6875rem] leading-snug whitespace-pre-wrap">
                {JSON.stringify(call.ok ? call.result : call.result.error, null, 2)}
              </pre>
            </details>
          </li>
        ))}
      </ol>
    </details>
  )
}
