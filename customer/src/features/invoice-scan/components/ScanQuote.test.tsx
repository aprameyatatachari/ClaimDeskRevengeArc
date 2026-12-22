import { useState } from 'react'
import { fetchAgentsStatus } from '@claimdesk/shared/agents'
import { ApiError } from '@claimdesk/shared/http'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { DraftLine } from '@/features/filing/draft'
import { renderWithProviders } from '@/test/render'

import { scanQuoteOnServer, type ServerQuote } from '../api'
import { readText } from '../read-text'
import { ScanQuote } from './ScanQuote'

vi.mock('../read-text', () => ({ readText: vi.fn() }))
vi.mock('../api', () => ({ scanQuoteOnServer: vi.fn() }))
vi.mock('@claimdesk/shared/agents', async (original) => ({
  ...(await original<typeof import('@claimdesk/shared/agents')>()),
  fetchAgentsStatus: vi.fn(),
}))

const PHOTO = new File(['x'], 'quote.jpg', { type: 'image/jpeg' })
const PDF = new File(['x'], 'quote.pdf', { type: 'application/pdf' })
const DOOR_QUOTE: ServerQuote = {
  lines: [{ item: 'Rear door', part_type: 'metal', amount_inr: 12000 }],
  printed_totals: [12000],
  unread_pages: 0,
}
const TYPED: DraftLine = { rowId: 'typed', item: 'Tyre', part_type: 'rubber', amount_inr: 4500 }

function Estimate({ initial }: { initial: DraftLine[] }) {
  const [lines, setLines] = useState(initial)
  return (
    <>
      <ScanQuote lines={lines} onChange={setLines} />
      <button onClick={() => setLines([...lines, TYPED])}>Type a line</button>
      <p>Estimate: {lines.map((line) => `${line.item} ${line.amount_inr}`).join(', ')}</p>
    </>
  )
}

async function scan(read: () => Promise<string>, initial: DraftLine[] = []) {
  vi.mocked(readText).mockImplementationOnce(read)
  renderWithProviders(<Estimate initial={initial} />)
  await userEvent.upload(screen.getByLabelText("Photo of the garage's quote"), PHOTO)
}

async function scanOnServer(read: () => Promise<ServerQuote>, file = PHOTO) {
  vi.mocked(fetchAgentsStatus).mockResolvedValue({
    enabled: true,
    model: 'test-model',
    reads_quotes: true,
  })
  vi.mocked(scanQuoteOnServer).mockImplementationOnce(read)
  renderWithProviders(<Estimate initial={[]} />)
  await userEvent.upload(await screen.findByLabelText("Photo or PDF of the garage's quote"), file)
}

beforeEach(() => {
  vi.mocked(readText).mockReset()
  vi.mocked(scanQuoteOnServer).mockReset()
  vi.mocked(fetchAgentsStatus).mockResolvedValue({
    enabled: false,
    model: null,
    reads_quotes: false,
  })
})

describe('ScanQuote on this device', () => {
  it('adds the lines it read and says they match the total', async () => {
    await scan(() => Promise.resolve('Rear door 12,000\nTotal 12,000'))

    expect(await screen.findByText(/Added 1 line\. Your lines add up/)).toBeInTheDocument()
    expect(screen.getByText('Estimate: Rear door 12000')).toBeInTheDocument()
  })

  it('warns when the whole estimate and the printed total disagree', async () => {
    await scan(() => Promise.resolve('Rear door 12,000\nTotal 12,000'), [TYPED])

    expect(await screen.findByText(/wrong, missing or extra/)).toBeInTheDocument()
  })

  it('takes back only the lines from the photo', async () => {
    await scan(() => Promise.resolve('Rear door 12,000'), [TYPED])

    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove the lines from this quote' }),
    )

    expect(screen.getByText('Estimate: Tyre 4500')).toBeInTheDocument()
  })

  it('keeps a line typed while the photo was being read', async () => {
    let finish: (text: string) => void = () => {}
    await scan(() => new Promise((resolve) => (finish = resolve)))
    await userEvent.click(screen.getByRole('button', { name: 'Type a line' }))

    finish('Rear door 12,000')

    expect(await screen.findByText('Estimate: Tyre 4500, Rear door 12000')).toBeInTheDocument()
  })

  it('adds nothing when no priced line was found', async () => {
    await scan(() => Promise.resolve('a cat'))

    expect(await screen.findByText(/couldn’t find any priced lines/)).toBeInTheDocument()
    expect(screen.getByText('Estimate:')).toBeInTheDocument()
  })

  it('recovers when the reader fails', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined)
    await scan(() => Promise.reject(new Error('no wasm')))

    expect(await screen.findByText(/couldn’t read that photo/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Fill in from a photo/ })).toBeEnabled()
  })
})

describe('ScanQuote with the AI reader', () => {
  it('says where the file goes and adds the lines the server read', async () => {
    await scanOnServer(() => Promise.resolve(DOOR_QUOTE))

    expect(await screen.findByText(/Added 1 line\. Your lines add up/)).toBeInTheDocument()
    expect(screen.getByText('Estimate: Rear door 12000')).toBeInTheDocument()
    expect(screen.getByText(/sent to an outside AI service/)).toBeInTheDocument()
    expect(readText).not.toHaveBeenCalled()
  })

  it('reads the photo on this device when the server fails', async () => {
    vi.spyOn(console, 'warn').mockImplementationOnce(() => undefined)
    vi.mocked(readText).mockResolvedValueOnce('Rear door 12,000')
    await scanOnServer(() => Promise.reject(new ApiError(502, 'busy')))

    expect(await screen.findByText(/so this device did, which is less accurate/)).toBeVisible()
    expect(screen.getByText('Estimate: Rear door 12000')).toBeInTheDocument()
  })

  it('suggests a photo when the server can’t read a PDF', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined)
    await scanOnServer(() => Promise.reject(new ApiError(422, 'locked')), PDF)

    expect(await screen.findByText(/couldn’t read that PDF. Try a photo/)).toBeInTheDocument()
    expect(readText).not.toHaveBeenCalled()
  })

  it('says how many pages of a long PDF were left out', async () => {
    await scanOnServer(() => Promise.resolve({ ...DOOR_QUOTE, unread_pages: 2 }), PDF)

    expect(await screen.findByText(/The last 2 pages weren’t read/)).toBeInTheDocument()
  })
})

it('keeps the photo on this device until the server says it can read quotes', async () => {
  vi.mocked(fetchAgentsStatus).mockReturnValue(new Promise(() => {}))
  await scan(() => Promise.resolve('Rear door 12,000'))

  expect(await screen.findByText(/Added 1 line/)).toBeInTheDocument()
  expect(scanQuoteOnServer).not.toHaveBeenCalled()
})
