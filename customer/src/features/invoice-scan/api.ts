import type { EstimateLine } from '@claimdesk/shared/api-types'
import { apiFetch } from '@claimdesk/shared/http'

/** What the server's AI model read on a quote. `unread_pages` counts PDF pages past its limit. */
export type ServerQuote = {
  lines: EstimateLine[]
  printed_totals: number[]
  unread_pages: number
}

/** Have the server read a photo or PDF of a quote. It isn't stored there. */
export function scanQuoteOnServer(file: File): Promise<ServerQuote> {
  const form = new FormData()
  form.append('file', file)
  return apiFetch('/api/customer/quote-scan', { method: 'POST', body: form })
}
