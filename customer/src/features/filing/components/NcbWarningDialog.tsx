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
      <AlertDialogContent className="border-ink border-2">
        <AlertDialogHeader>
          <AlertDialogTitle>This claim costs more than it pays</AlertDialogTitle>
          <AlertDialogDescription>
            It pays about <strong className="tabular">{formatInr(payoutInr)}</strong>, but a paid
            claim resets your no-claim bonus, worth about{' '}
            <strong className="tabular">{formatInr(ncbAtStakeInr)}</strong> at renewal. Paying for
            the repair yourself would leave you about{' '}
            <strong className="tabular">{formatInr(ncbAtStakeInr - payoutInr)}</strong> better off.
            It's your choice either way.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my bonus, don't send</AlertDialogCancel>
          <AlertDialogAction onClick={onSend}>Send anyway</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
