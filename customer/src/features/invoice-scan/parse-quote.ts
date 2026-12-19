import type { EstimateLine } from '@claimdesk/shared/api-types'

/** What a garage's quote says, as far as its text could be read. */
export type ParsedQuote = {
  lines: EstimateLine[]
  /** Printed totals, to check the lines against. Includes both sub total and grand total. */
  printedTotals: number[]
}

const MAX_ITEM_LENGTH = 120
const MAX_AMOUNT_INR = 5_000_000
const MIN_ITEM_LETTERS = 3
const MAX_QUANTITY = 99
const PAISE_PER_RUPEE = 100
// Smaller numbers in a row are serial numbers and quantities, which prove nothing.
const MIN_RATE_INR = 100

// "8,500.00", "8500", "1,20,000", with stray spaces where the scan split a number.
const NUMBER = /\d[\d,]*(?:\.\d{1,2})?/g
const TOTAL_ROW = /\b(?:sub\s*total|grand\s*total|net\s*(?:amount|payable|total)|total)(?![a-z])/i
// "(?![a-z])" instead of a word boundary, because scans run words into numbers: "GST18%".
// Rows with numbers that are never a part or a job.
const OTHER_ROW =
  /\b(?:c?gst|sgst|igst|gstin|tax|discount|round(?:ed)?\s*off|invoice|estimate\s*(?:no|number|date)|bill\s*no|date|phone|ph|mob(?:ile)?|reg(?:istration|n)?\s*no|chassis|engine\s*no|policy|advance|balance)(?![a-z])/i

// First match wins: a "bumper paint" line is paint work, whatever the bumper is made of.
const PART_TYPE_WORDS: [partType: string, words: RegExp][] = [
  ['labour', /labou?r|fitting|fitment|removal|refit|denting|repair|alignment|service/i],
  ['paint', /paint|primer|lacquer|polish/i],
  ['glass', /glass|windshield|windscreen|mirror/i],
  ['rubber', /rubber|tyre|tire|tube|beading|hose|belt|bush/i],
  ['fibreglass', /fib(?:re|er)/i],
  ['plastic', /plastic|bumper|grill|lamp|light|trim|clip|cladding|liner|garnish/i],
]

function partTypeOf(item: string): string {
  return PART_TYPE_WORDS.find(([, words]) => words.test(item))?.[0] ?? 'metal'
}

/** Join numbers the scan split at their separators: "8, 500. 00" becomes "8,500.00". */
function joinSplitNumbers(row: string): string {
  return row.replace(/(\d)\s*([,.])\s+(?=\d)/g, '$1$2').replace(/(\d)\s+([,.])(?=\d)/g, '$1$2')
}

function toRupees(text: string): number {
  return Math.round(Number(text.replaceAll(',', '')))
}

/**
 * The last number of a row, allowing for a misread rupee sign. Scans often read "₹6,200" as
 * "26,200", so when dropping the first digit gives a quantity × a rate printed earlier in the
 * row, that is the amount. Scans lose decimal points too, so "620000" also counts as 6,200.00.
 */
function amountOf(numbers: number[]): number {
  const printed = numbers[numbers.length - 1]
  const withoutFirstDigit = Number(String(printed).slice(1))
  if (withoutFirstDigit === 0) return printed
  const earlier = numbers.slice(0, -1)
  const quantities = [1, ...earlier.filter((number) => number > 1 && number <= MAX_QUANTITY)]
  const rates = earlier.flatMap((number) => [number, number / PAISE_PER_RUPEE])
  const isProven = quantities.some((quantity) =>
    rates.some((rate) => rate >= MIN_RATE_INR && quantity * rate === withoutFirstDigit),
  )
  return isProven ? withoutFirstDigit : printed
}

/** The words of a row before its first price column, without its serial number. */
function itemOf(row: string): string {
  return row
    .replace(/^\W*\d{1,2}[\s.)\]:-]+(?=\S*[a-z])/i, '')
    .replace(/(?:[^\w\s)]|\brs\b\.?|\binr\b|\d[\d,.]*|\s)+$/i, '')
    .replace(/(?:\s+(?:[^\w\s]+|\d[\d,.]*|rs\.?))+$/i, '')
    .trim()
    .slice(0, MAX_ITEM_LENGTH)
}

/** Read the parts, jobs and totals out of a scanned quote, one row of text at a time. */
export function parseQuote(text: string): ParsedQuote {
  const quote: ParsedQuote = { lines: [], printedTotals: [] }
  for (const row of text.split('\n').map(joinSplitNumbers)) {
    const numbers = (row.match(NUMBER) ?? []).map(toRupees)
    if (numbers.length === 0) continue
    const amount = amountOf(numbers)
    if (TOTAL_ROW.test(row)) {
      quote.printedTotals.push(amount)
      continue
    }
    const item = itemOf(row)
    const letters = item.replace(/[^a-z]/gi, '').length
    // Without words before it, or with nothing after them, this isn't a priced row.
    if (OTHER_ROW.test(row) || letters < MIN_ITEM_LETTERS || !/\d\W*$/.test(row)) continue
    if (amount <= 0 || amount > MAX_AMOUNT_INR) continue
    quote.lines.push({ item, part_type: partTypeOf(item), amount_inr: amount })
  }
  return quote
}

/**
 * `match` or `differ` against the totals printed on the quote, or `unknown` when none could be
 * read. Pass the whole estimate, so lines left from an earlier photo are counted too.
 */
export function checkTotal(
  lines: EstimateLine[],
  printedTotals: number[],
): 'match' | 'differ' | 'unknown' {
  if (printedTotals.length === 0) return 'unknown'
  const sum = lines.reduce((total, line) => total + line.amount_inr, 0)
  return printedTotals.includes(sum) ? 'match' : 'differ'
}
