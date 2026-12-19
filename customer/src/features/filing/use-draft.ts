import { useCallback, useEffect, useState } from 'react'

import { EMPTY_DRAFT, type ClaimDraft } from './draft'

const STORAGE_PREFIX = 'claimdesk.draft.'
const SAVE_DELAY_MS = 400

/** Put a draft on this device, so the filing form opens with it (used to reopen a claim). */
export function storeDraft(policyNo: string, draft: ClaimDraft): void {
  localStorage.setItem(STORAGE_PREFIX + policyNo, JSON.stringify(draft))
}

/**
 * Start a claim from answers given elsewhere (the claim check, roadside mode). A claim the
 * customer has already begun is never overwritten: returns false and leaves it as it was.
 */
export function beginDraft(policyNo: string, answers: Partial<ClaimDraft>): boolean {
  if (readDraft(policyNo).claimType !== null) return false
  storeDraft(policyNo, { ...EMPTY_DRAFT, ...answers })
  return true
}

/** The draft kept on this device for a policy, or an empty one. */
export function readDraft(policyNo: string): ClaimDraft {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + policyNo)
    if (!raw) return EMPTY_DRAFT
    const draft = { ...EMPTY_DRAFT, ...(JSON.parse(raw) as Partial<ClaimDraft>) }
    return {
      ...draft,
      estimate: draft.estimate.map((line) => ({
        ...line,
        rowId: line.rowId ?? crypto.randomUUID(),
      })),
    }
  } catch {
    return EMPTY_DRAFT
  }
}

/** The claim draft for one policy, saved on this device as the customer types. */
export function useDraft(policyNo: string) {
  const [draft, setDraft] = useState<ClaimDraft>(() => readDraft(policyNo))
  const [hasSavedDraft] = useState(() => localStorage.getItem(STORAGE_PREFIX + policyNo) !== null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      localStorage.setItem(STORAGE_PREFIX + policyNo, JSON.stringify(draft))
    }, SAVE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [draft, policyNo])

  const update = useCallback((changes: Partial<ClaimDraft>) => {
    setDraft((current) => ({ ...current, ...changes }))
  }, [])

  const discard = useCallback(() => {
    localStorage.removeItem(STORAGE_PREFIX + policyNo)
    setDraft(EMPTY_DRAFT)
  }, [policyNo])

  return { draft, update, discard, hasSavedDraft }
}
