/** Today's date on this device as YYYY-MM-DD, the format date inputs and the API use. */
export function todayIso(now: Date = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
