import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import type { DraftLine } from '@/features/filing/draft'

import { readText } from '../read-text'
import { ScanQuote } from './ScanQuote'

vi.mock('../read-text', () => ({ readText: vi.fn() }))

const PHOTO = new File(['x'], 'quote.jpg', { type: 'image/jpeg' })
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
  render(<Estimate initial={initial} />)
  await userEvent.upload(screen.getByLabelText("Photo of the garage's quote"), PHOTO)
}

describe('ScanQuote', () => {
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
      await screen.findByRole('button', { name: 'Remove the lines from this photo' }),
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
