import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog'
import { Button } from '@/shared/ui/button'

import { useClaimActions } from '../use-claim'

/** Withdrawing can't be undone, so it asks once. */
export function WithdrawButton({ claimId }: { claimId: string }) {
  const { withdraw } = useClaimActions(claimId)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="ghost"
          className="text-alarm justify-start px-0 underline underline-offset-4"
        >
          Withdraw this claim
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Withdraw claim {claimId}?</AlertDialogTitle>
          <AlertDialogDescription>
            We'll stop work on it and you won't be paid for this incident. You can't reopen a
            withdrawn claim, but you can file a new one.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my claim</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => withdraw.mutate()}
            disabled={withdraw.isPending}
          >
            Withdraw claim
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
