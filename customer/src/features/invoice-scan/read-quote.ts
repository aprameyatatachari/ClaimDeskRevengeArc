import { scanQuoteOnServer } from './api'
import { parseQuote, type ParsedQuote } from './parse-quote'
import { readText } from './read-text'

/** A quote as read, by which reader, and how many pages of a PDF were left out. */
export type QuoteReading = ParsedQuote & { readBy: 'server' | 'device'; unreadPages: number }

type Options = {
  /** Whether the file may be sent to the server's AI model. */
  useServer: boolean
  /** Called with 0 to 1 while this device reads. The server reports no progress. */
  onDeviceProgress: (fraction: number) => void
}

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

/**
 * Read a quote with the server's AI model when allowed, and on this device when it isn't or when
 * the server fails. The device can't read PDFs, so for those the server's error is thrown.
 */
export async function readQuote(
  file: File,
  { useServer, onDeviceProgress }: Options,
): Promise<QuoteReading> {
  if (useServer) {
    try {
      const quote = await scanQuoteOnServer(file)
      return {
        lines: quote.lines,
        printedTotals: quote.printed_totals,
        readBy: 'server',
        unreadPages: quote.unread_pages,
      }
    } catch (error) {
      if (isPdf(file)) throw error
      console.warn('The server could not read the quote, so this device will', error)
    }
  }
  onDeviceProgress(0)
  const quote = parseQuote(await readText(file, onDeviceProgress))
  return { ...quote, readBy: 'device', unreadPages: 0 }
}
