/** Formatting for rupees, dates and the rules vocabulary. All times are naive IST. */

const INR = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const DATE_TIME = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})
const MS_PER_HOUR = 3_600_000

/** Whole rupees with Indian grouping: 125000 -> "₹1,25,000". */
export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return INR.format(Math.round(amount))
}

/** Parse an API timestamp or date. The API sends IST without a suffix. */
export function parseApiDate(value: string): Date {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value)
}

export function formatDate(value: string | null | undefined): string {
  return value ? DATE.format(parseApiDate(value)) : '—'
}

export function formatDateTime(value: string | null | undefined): string {
  return value ? DATE_TIME.format(parseApiDate(value)) : '—'
}

/** "in 5 hours", "2 days ago": coarse and calm, for deadlines and ages. */
export function formatRelative(value: string, now: Date = new Date()): string {
  const hours = (parseApiDate(value).getTime() - now.getTime()) / MS_PER_HOUR
  const abs = Math.abs(hours)
  const unit = abs >= 48 ? `${Math.round(abs / 24)} days` : `${Math.max(1, Math.round(abs))} hours`
  if (abs < 1) return hours >= 0 ? 'within the hour' : 'just now'
  return hours >= 0 ? `in ${unit}` : `${unit} ago`
}

export const DOCUMENT_LABELS: Record<string, string> = {
  RC: 'Registration certificate (RC)',
  DRIVING_LICENCE: 'Driving licence',
  REPAIR_ESTIMATE: 'Repair estimate',
  PHOTOS: 'Damage photos',
  FIR: 'Police FIR',
  BOTH_KEYS: 'Both car keys',
}

export const CLAIM_TYPE_LABELS: Record<string, string> = {
  accident: 'Accident damage',
  theft: 'Theft',
  flood: 'Flood or water damage',
  glass: 'Broken glass',
}

export const PART_TYPE_LABELS: Record<string, string> = {
  plastic: 'Plastic',
  rubber: 'Rubber',
  fibreglass: 'Fibreglass',
  glass: 'Glass',
  paint: 'Paint',
  labour: 'Labour',
  metal: 'Metal',
  total: 'Whole vehicle',
}

export function documentLabel(code: string): string {
  return DOCUMENT_LABELS[code] ?? code.replaceAll('_', ' ').toLowerCase()
}
