import { useMutation, useQueryClient } from '@tanstack/react-query'
import { RotateCcw, Timer } from 'lucide-react'
import { toast } from 'sonner'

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

import { resetDemo, runSla } from '../api'

/** Demo-mode controls: run the SLA job now, or put the seed data back. */
export function DemoControls() {
  const queryClient = useQueryClient()
  const refresh = () => void queryClient.invalidateQueries()

  const sla = useMutation({
    mutationFn: runSla,
    onSuccess: (result) => {
      refresh()
      toast.success(
        result.actions.length === 0
          ? 'SLA job ran. Nothing was due.'
          : `SLA job ran: ${result.actions.map((a) => `${a.claim_id} ${a.action}`).join(', ')}`,
      )
    },
    onError: (error) => toast.error(error.message),
  })
  const reset = useMutation({
    mutationFn: resetDemo,
    onSuccess: (result) => {
      refresh()
      toast.success(`Demo data reset: ${result.claims} claims.`)
    },
    onError: (error) => toast.error(error.message),
  })

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        className="border-ink"
        disabled={sla.isPending}
        onClick={() => sla.mutate()}
      >
        <Timer aria-hidden="true" />
        Run SLA now
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="sm" variant="ghost">
            <RotateCcw aria-hidden="true" />
            Reset demo
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent className="border-ink border-2">
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all demo data?</AlertDialogTitle>
            <AlertDialogDescription>
              Every claim, photo, note and message is deleted and the seed claims come back. This
              can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => reset.mutate()}>
              Reset demo data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
