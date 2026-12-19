import { makeOpsClaim } from '@/test/factories'

import { insertTemplate, messageTemplates } from './message-templates'
import type { OpsClaim } from './types'

const BASE = makeOpsClaim()
const KEEP = { status: '', requestedDocuments: [] as string[] }
const move = (status: string, requestedDocuments: string[] = []) => ({ status, requestedDocuments })
const ids = (claim: OpsClaim, to = KEEP) => messageTemplates(claim, to).map(({ id }) => id)

describe('messageTemplates', () => {
  it('offers a message for each flag that sent the claim to review', () => {
    const claim = makeOpsClaim({ flags: ['EARLY_CLAIM', 'DUPLICATE_SUSPECTED'] })

    expect(ids(claim)).toEqual(['early-claim', 'duplicate', 'still-checking'])
  })

  it('gives the policy dates when rejecting for an inactive policy', () => {
    const claim = makeOpsClaim({ matched_rule: 'R1', status: 'REJECT_RECOMMENDED' })

    const [template] = messageTemplates(claim, move('REJECTED'))

    expect(template.text).toContain('15 Mar 2026 to 14 Mar 2027')
    expect(template.text).toContain('8 Dec 2026')
  })

  it('names every exclusion the customer declared when rejecting', () => {
    const claim = makeOpsClaim({
      matched_rule: 'R2',
      declarations: { ...BASE.declarations, alcohol_involved: true, cause: 'wear_and_tear' },
    })

    const [template] = messageTemplates(claim, move('REJECTED'))

    expect(template.text).toContain(
      'alcohol or drugs were involved and the cause was wear and tear',
    )
  })

  it('leaves the reason to ops when no rule explains the rejection', () => {
    expect(ids(BASE, move('REJECTED'))).toEqual([])
  })

  it('never hints at a recommended rejection while the claim is open', () => {
    for (const matched_rule of ['R1', 'R2']) {
      const claim = makeOpsClaim({
        matched_rule,
        status: 'REJECT_RECOMMENDED',
        flags: ['EXCLUSION'],
      })

      expect(ids(claim)).toEqual(['still-checking'])
    }
  })

  it('explains only the documents being asked for', () => {
    const [template] = messageTemplates(BASE, move('DOCS_PENDING', ['FIR']))

    expect(template.text).toContain('police station')
    expect(template.text).not.toContain('garage')
    expect(ids(BASE, move('DOCS_PENDING'))).toEqual([])
  })

  it('explains the deductions when approving, leaving out those that are zero', () => {
    const payout = { ...BASE.decision.payout, after_depreciation_inr: 20_000 }
    const worn = makeOpsClaim({ decision: { ...BASE.decision, payout } })

    expect(messageTemplates(worn, move('APPROVED'))[0].text).toContain('₹2,600 for wear')
    expect(messageTemplates(BASE, move('APPROVED'))[0].text).not.toContain('wear')
  })

  it('offers nothing on a final claim', () => {
    expect(ids(makeOpsClaim({ status: 'SETTLED', allowed_transitions: [] }))).toEqual([])
  })
})

describe('insertTemplate', () => {
  const [first, second] = [
    { id: 'a', title: 'A', text: 'First text.' },
    { id: 'b', title: 'B', text: 'Second text.' },
  ]
  const offered = [first, second]

  it('swaps an untouched template for another', () => {
    expect(insertTemplate('', first, offered)).toBe('First text.')
    expect(insertTemplate('First text.', second, offered)).toBe('Second text.')
  })

  it('keeps what ops typed and adds below it, once', () => {
    const added = insertTemplate('Hello Rahul.', first, offered)

    expect(added).toBe('Hello Rahul.\n\nFirst text.')
    expect(insertTemplate(added, first, offered)).toBe(added)
  })
})
