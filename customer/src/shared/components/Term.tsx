import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'

const GLOSSARY: Record<string, string> = {
  IDV: 'Insured Declared Value: the most your policy pays for the car in a policy year.',
  NCB: 'No-claim bonus: your renewal discount for a claim-free year. A paid claim resets it to 0%.',
  deductible: 'The ₹1,000 you pay yourself on every claim. We take it off the payout.',
  depreciation:
    'Parts lose value with age, so we pay less than the new-part price: 50% less for plastic and rubber, 0% for glass and labour, and up to 40% for metal on older cars.',
  'zero-dep':
    'Your zero-depreciation add-on: we pay full part prices on your first two approved claims each policy year.',
  cashless:
    'At a network garage we pay the garage directly. Elsewhere you pay and we reimburse you.',
}

type Props = { term: keyof typeof GLOSSARY; children?: React.ReactNode }

/** An insurance word with its plain-English meaning one tap away. */
export function Term({ term, children }: Props) {
  return (
    <Popover>
      <PopoverTrigger className="cursor-help underline decoration-dotted decoration-2 underline-offset-4 focus-visible:outline-3">
        {children ?? term}
      </PopoverTrigger>
      <PopoverContent className="border-ink max-w-xs border-2 text-sm leading-relaxed">
        <p className="font-bold">{children ?? term}</p>
        <p className="text-muted-foreground mt-1">{GLOSSARY[term]}</p>
      </PopoverContent>
    </Popover>
  )
}
