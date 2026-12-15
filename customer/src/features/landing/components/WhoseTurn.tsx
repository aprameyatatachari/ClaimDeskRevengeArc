import { cn } from '@/shared/lib/utils'

type Turn = { owner: string; tone: 'marker' | 'sky' | 'mint'; title: string; detail: string }

// The same three colours the claim page uses: yellow is your move, blue is ours, green is done.
const TURNS: Turn[] = [
  {
    owner: 'Your turn',
    tone: 'marker',
    title: 'Add your driving licence',
    detail: 'We tell you exactly what is missing and the date we need it by.',
  },
  {
    owner: 'We’re on it',
    tone: 'sky',
    title: 'A claims handler is checking the photos',
    detail: 'You see who has the claim and when to expect an answer.',
  },
  {
    owner: 'Settled',
    tone: 'mint',
    title: 'Paid to the garage',
    detail: 'The final amount, and a message, the moment it is paid.',
  },
]

const TONE_CLASS = {
  marker: 'bg-marker text-ink',
  sky: 'bg-sky text-sky-ink',
  mint: 'bg-mint text-mint-ink',
}

/** An example claim's next step at each stage, in the colours the real claim page uses. */
export function WhoseTurn() {
  return (
    <ol aria-label="Example claim stages" className="border-ink grid border-2 md:grid-cols-3">
      {TURNS.map((turn) => (
        <li
          key={turn.owner}
          className="border-ink border-b-2 last:border-b-0 md:border-r-2 md:border-b-0 md:last:border-r-0"
        >
          <p className={cn('px-4 py-2 text-sm font-black', TONE_CLASS[turn.tone])}>{turn.owner}</p>
          <div className="space-y-1 px-4 py-4">
            <p className="font-bold">{turn.title}</p>
            <p className="text-graphite text-sm">{turn.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
