import { checkTotal, parseQuote } from './parse-quote'

// Exactly what the scanner returned for a clean quote and for a tilted, noisy photo of it.
const CLEAN = `Silk Board Motors
GSTIN 29ABCDE1234F1Z5 Ph 9845012345
Estimate No. 1182 Date 12/12/2026 KA01AB1234
No Description Qty Rate Amount
1 Front bumper assembly 1 8,500.00 Rs. 8,500.00

2 Headlamp LH 1 6,200.00 Rs. 6,200.00
3 Bonnet panel repair 1 4,750.00 Rs. 4,750.00
4 Painting 2 panels 2 3,000.00 Rs. 6,000.00
5 Labour charges 1 2,400.00 Rs. 2,400.00
Sub total Rs. 27,850.00
GST 18% Rs. 5,013.00
Grand Total Rs. 32,863.00`

const items = (text: string) =>
  parseQuote(text).lines.map(({ item, amount_inr }) => [item, amount_inr])

describe('parseQuote', () => {
  it('reads the parts and jobs, and leaves out the heading, tax and totals', () => {
    expect(parseQuote(CLEAN)).toEqual({
      lines: [
        { item: 'Front bumper assembly', part_type: 'plastic', amount_inr: 8500 },
        { item: 'Headlamp LH', part_type: 'plastic', amount_inr: 6200 },
        { item: 'Bonnet panel repair', part_type: 'labour', amount_inr: 4750 },
        { item: 'Painting 2 panels', part_type: 'paint', amount_inr: 6000 },
        { item: 'Labour charges', part_type: 'labour', amount_inr: 2400 },
      ],
      printedTotals: [27_850, 32_863],
    })
  })

  it('undoes a rupee sign misread as a digit when quantity and rate prove it', () => {
    expect(items('2 Headlamp LH 1 6,200.00 26,200.00')).toEqual([['Headlamp LH', 6200]])
    expect(items('4 Wheel rim 2 3,000.00 36,000.00')).toEqual([['Wheel rim', 6000]])
  })

  it('still finds the proof when the scan broke up the rate or lost its decimal point', () => {
    expect(items('2 Headlamp LH ; 1 : 6 ,200 00 26,200.00')).toEqual([['Headlamp LH', 6200]])
    expect(items('3 Bonnet panel 1 475000 24,750.00')).toEqual([['Bonnet panel', 4750]])
  })

  it('does not take a serial number or quantity as proof', () => {
    expect(items('5 Clip set 2 210')).toEqual([['Clip set', 210]])
  })

  it('keeps an amount it has no proof against', () => {
    expect(items('Headlamp 26,200.00')).toEqual([['Headlamp', 26_200]])
  })

  it('joins numbers split by the scan', () => {
    expect(items('Door skin 8, 500. 00')).toEqual([['Door skin', 8500]])
  })

  it('reads plain rows without a serial number or columns', () => {
    expect(items('Rear door - ₹12,000\nTyre 4500/-')).toEqual([
      ['Rear door', 12_000],
      ['Tyre', 4500],
    ])
  })

  it('leaves out tax that the scan ran into its rate', () => {
    expect(items('GST18% 5,013.00')).toEqual([])
  })

  it('finds nothing in text that is not a quote', () => {
    expect(parseQuote('Happy birthday\n\n~ ¥ .')).toEqual({ lines: [], printedTotals: [] })
    expect(parseQuote('')).toEqual({ lines: [], printedTotals: [] })
  })
})

describe('checkTotal', () => {
  const lines = [{ item: 'Door', part_type: 'metal', amount_inr: 5000 }]

  it.each([
    [[5000, 5900], 'match'],
    [[25_000], 'differ'],
    [[], 'unknown'],
  ] as const)('compares the lines with printed totals %j', (printedTotals, result) => {
    expect(checkTotal(lines, [...printedTotals])).toBe(result)
  })
})
