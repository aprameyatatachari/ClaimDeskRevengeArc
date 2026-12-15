import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { PageMessage } from '@/shared/components/PageMessage'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { adminKeys, fetchGarages } from '../api'
import { GarageForm } from './GarageForm'
import { RowButton } from './RowButton'

/** Every garage, removed ones included, with a side panel to add or edit one. */
export function GaragesPage() {
  const garages = useQuery({ queryKey: adminKeys.garages, queryFn: fetchGarages })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = garages.data?.find((garage) => garage.garage_id === selectedId) ?? null

  if (garages.isError)
    return (
      <PageMessage
        title="Garages didn't load"
        detail={garages.error.message}
        actionLabel="Try again"
        onAction={() => void garages.refetch()}
      />
    )
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="border-ink overflow-x-auto border-2">
        {garages.isPending ? (
          <Skeleton className="m-4 h-64" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Garage</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Network</TableHead>
                <TableHead className="text-right">Claims</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {garages.data.map((garage) => (
                <TableRow
                  key={garage.garage_id}
                  aria-current={garage.garage_id === selectedId ? 'true' : undefined}
                  className="aria-[current=true]:bg-paper-2"
                >
                  <TableCell>
                    <RowButton onClick={() => setSelectedId(garage.garage_id)}>
                      {garage.garage_id}
                    </RowButton>
                  </TableCell>
                  <TableCell className={garage.active ? undefined : 'text-graphite line-through'}>
                    {garage.name}
                  </TableCell>
                  <TableCell>{garage.city}</TableCell>
                  <TableCell>{garage.network ? 'Cashless' : 'Reimbursement'}</TableCell>
                  <TableCell className="tabular text-right">{garage.claims}</TableCell>
                  <TableCell className="text-xs font-bold">
                    {garage.active ? 'Taking claims' : 'Removed'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <div className="space-y-3">
        {selected ? (
          <Button
            variant="outline"
            className="border-ink w-full"
            onClick={() => setSelectedId(null)}
          >
            Add a new garage instead
          </Button>
        ) : null}
        <GarageForm
          key={selected ? `${selected.garage_id}-${selected.active}` : 'new'}
          garage={selected}
          onDone={() => setSelectedId(null)}
        />
      </div>
    </div>
  )
}
