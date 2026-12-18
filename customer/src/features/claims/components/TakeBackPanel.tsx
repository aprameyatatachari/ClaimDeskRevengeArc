import { formatDateTime } from '@claimdesk/shared/format'
import { LoaderCircle, PencilLine } from 'lucide-react'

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
import { useNow } from '@/shared/hooks/use-now'

import { minutesLeftToTakeBack } from '../take-back'
import type { ClaimDetail } from '../types'
import { useTakeBack } from '../use-take-back'

const TICK_MS = 15_000

type Props = { claim: ClaimDetail & { take_back_until: string } }

/** For the first minutes after filing: take the claim back, fix it, and send it again. */
export function TakeBackPanel({ claim }: Props) {
  const now = useNow(TICK_MS)
  const takeBack = useTakeBack(claim)
  const minutesLeft = minutesLeftToTakeBack(claim.take_back_until, now)
  if (minutesLeft === 0) return null

  return (
    <section aria-labelledby="take-back-title" className="take-back">
      <div>
        <h2 id="take-back-title" className="take-back-title">
          Spotted a mistake?
        </h2>
        <p className="take-back-detail">
          You can take this claim back and change it for{' '}
          <span className="tabular">
            {minutesLeft} more minute{minutesLeft === 1 ? '' : 's'}
          </span>{' '}
          (until {formatDateTime(claim.take_back_until)}), as long as nobody has started on it.
        </p>
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline" disabled={takeBack.isPending}>
            {takeBack.isPending ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <PencilLine aria-hidden="true" />
            )}
            Take back and edit
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Take claim {claim.claim_id} back?</AlertDialogTitle>
            <AlertDialogDescription>
              We’ll stop this claim and open your answers and photos in the form. When you send it
              again it gets a new reference, and the rules check it afresh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it as sent</AlertDialogCancel>
            <AlertDialogAction onClick={() => takeBack.mutate()}>
              Take back and edit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {takeBack.isError ? (
        <p role="alert" className="form-alert take-back-error">
          {takeBack.error.message}
        </p>
      ) : null}
    </section>
  )
}
