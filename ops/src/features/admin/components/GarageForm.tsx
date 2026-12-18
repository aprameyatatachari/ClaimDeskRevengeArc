import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Label } from '@/shared/ui/label'

import { adminKeys, createGarage, removeGarage, updateGarage, type AdminGarage } from '../api'
import { AdminPanel } from './AdminPanel'
import { ConfirmButton } from './ConfirmButton'
import { FormAlert } from './FormAlert'
import { TextField } from './TextField'

type Props = { garage: AdminGarage | null; onDone: () => void }

/** Add a garage, or edit, remove or bring back the one picked in the table. */
export function GarageForm({ garage, onDone }: Props) {
  const [name, setName] = useState(garage?.name ?? '')
  const [city, setCity] = useState(garage?.city ?? '')
  const [network, setNetwork] = useState(garage?.network ?? true)
  const [showProblems, setShowProblems] = useState(false)
  const queryClient = useQueryClient()
  const refresh = () => void queryClient.invalidateQueries({ queryKey: adminKeys.garages })
  const problems = [
    name.trim() ? null : 'Enter the garage name.',
    city.trim() ? null : 'Enter the city.',
  ].filter((problem): problem is string => problem !== null)
  const input = { name: name.trim(), city: city.trim(), network }

  const save = useMutation({
    mutationFn: (active: boolean) =>
      garage ? updateGarage(garage.garage_id, { ...input, active }) : createGarage(input),
    onSuccess: (saved) => {
      refresh()
      toast.success(
        garage ? `${saved.garage_id} saved.` : `${saved.name} added as ${saved.garage_id}.`,
      )
      onDone()
    },
  })
  const remove = useMutation({
    mutationFn: () => removeGarage(garage?.garage_id ?? ''),
    onSuccess: (result) => {
      refresh()
      toast.success(
        result.deleted
          ? `${result.garage_id} deleted.`
          : `${result.garage_id} no longer takes new claims. Its old claims still show it.`,
      )
      onDone()
    },
  })

  const submit = (active: boolean) => {
    if (problems.length > 0) return setShowProblems(true)
    save.mutate(active)
  }

  return (
    <AdminPanel title={garage ? `Edit ${garage.garage_id}` : 'Add a garage'}>
      <TextField id="garage-name" label="Name" value={name} onValueChange={setName} />
      <TextField id="garage-city" label="City" value={city} onValueChange={setCity} />
      <div className="flex items-center gap-2">
        <Checkbox
          id="garage-network"
          checked={network}
          onCheckedChange={(checked) => setNetwork(checked === true)}
        />
        <Label htmlFor="garage-network">Network garage (cashless repair)</Label>
      </div>
      {garage && !garage.active ? (
        <p className="text-graphite text-sm">Removed: customers can't choose it for new claims.</p>
      ) : null}
      <FormAlert messages={showProblems ? problems : []} />
      <FormAlert
        messages={[save.error?.message, remove.error?.message].filter(
          (message): message is string => Boolean(message),
        )}
      />
      <div className="flex gap-2">
        <Button
          className="h-9 flex-1 font-semibold"
          disabled={save.isPending}
          onClick={() => submit(garage?.active ?? true)}
        >
          {save.isPending ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
          {garage ? 'Save changes' : 'Add garage'}
        </Button>
        {garage && !garage.active ? (
          <Button
            variant="outline"
            className="border-ink h-9"
            disabled={save.isPending}
            onClick={() => submit(true)}
          >
            Bring back
          </Button>
        ) : null}
        {garage?.active ? (
          <ConfirmButton
            label="Remove"
            title={`Remove ${garage.name}?`}
            description={
              garage.claims > 0
                ? `It stays on its ${garage.claims} existing claim${garage.claims === 1 ? '' : 's'} but customers can't choose it for new ones. You can bring it back later.`
                : 'No claim has used it, so it is deleted for good.'
            }
            confirmLabel="Remove garage"
            disabled={remove.isPending}
            onConfirm={() => remove.mutate()}
          />
        ) : null}
      </div>
    </AdminPanel>
  )
}
