import { formatInr } from '@claimdesk/shared/format'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'

type Props = {
  open: boolean
  payoutInr: number
  ncbAtStakeInr: number
  onSend: () => void
  onCancel: () => void
}

/**
 * Asked before sending when the claim pays less than the no-claim bonus it would cost.
 * Cancelling keeps the draft, so the customer can come back to it later.
 */
export function NcbWarningDialog({ open, payoutInr, ncbAtStakeInr, onSend, onCancel }: Props) {
  return (
    <AlertDialog open={open} onOpenChange={(isOpen) => (isOpen ? undefined : onCancel())}>
      <AlertDialogContent className="receipt-sheet">
        <AlertDialogHeader>
          <AlertDialogTitle>This claim costs more than it pays</AlertDialogTitle>
          <AlertDialogDescription>
            <span className="mb-3 grid grid-cols-2 gap-3 border-b border-dashed pb-3">
              <span>
                Estimated payout
                <strong className="tabular text-ink block text-2xl">{formatInr(payoutInr)}</strong>
              </span>
              <span>
                Bonus at stake
                <strong className="tabular text-ink block text-2xl">
                  {formatInr(ncbAtStakeInr)}
                </strong>
              </span>
            </span>
            A paid claim resets your renewal discount. Paying for the repair yourself would leave
            you about <strong className="tabular">{formatInr(ncbAtStakeInr - payoutInr)}</strong>{' '}
            better off. It's your choice either way.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="bg-ink text-paper">
            Keep my bonus, don't send
          </AlertDialogCancel>
          <AlertDialogAction onClick={onSend}>Send anyway</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
