import { parseApiDate } from '@claimdesk/shared/format'

const MS_PER_MINUTE = 60_000

/** Whole minutes left to take a claim back, rounded up; 0 once the window has closed. */
export function minutesLeftToTakeBack(until: string, now: Date): number {
  const remainingMs = parseApiDate(until).getTime() - now.getTime()
  return remainingMs <= 0 ? 0 : Math.ceil(remainingMs / MS_PER_MINUTE)
}
