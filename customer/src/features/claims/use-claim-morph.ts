import { useViewTransitionState } from 'react-router'

/**
 * Names shared between a ticket on the claims list and the header of its claim
 * page, so the browser can morph one into the other. Only the claim being
 * opened or left carries them, because each name must be unique on the page.
 */
export function useClaimMorph(claimId: string) {
  const isMorphing = useViewTransitionState(`/claims/${claimId}`)
  const name = (part: string) => (isMorphing ? `claim-${part}` : undefined)
  return { ticket: name('ticket'), title: name('title'), stamp: name('stamp') }
}
