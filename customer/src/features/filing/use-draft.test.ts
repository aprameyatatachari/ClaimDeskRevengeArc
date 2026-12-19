import { EMPTY_DRAFT } from './draft'
import { beginDraft, storeDraft } from './use-draft'

const KEY = 'claimdesk.draft.MP-1006'
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown

afterEach(() => localStorage.clear())

describe('beginDraft', () => {
  it('starts a claim from the answers given elsewhere', () => {
    expect(beginDraft('MP-1006', { claimType: 'glass' })).toBe(true)
    expect(stored()).toEqual({ ...EMPTY_DRAFT, claimType: 'glass' })
  })

  it('replaces a draft that was opened but never filled in', () => {
    storeDraft('MP-1006', EMPTY_DRAFT)

    expect(beginDraft('MP-1006', { claimType: 'glass' })).toBe(true)
  })

  it('never overwrites a claim the customer has begun', () => {
    const begun = { ...EMPTY_DRAFT, claimType: 'flood' as const, description: 'Underpass' }
    storeDraft('MP-1006', begun)

    expect(beginDraft('MP-1006', { claimType: 'glass' })).toBe(false)
    expect(stored()).toEqual(begun)
  })
})
