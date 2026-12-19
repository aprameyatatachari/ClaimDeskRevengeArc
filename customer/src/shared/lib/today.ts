/** Today's date on this device as YYYY-MM-DD, the format date inputs and the API use. */
export function todayIso(now: Date = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

/** The time on this device as the API writes times: local, to the second, with no zone. */
export function localIsoTime(now: Date = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19)
}
