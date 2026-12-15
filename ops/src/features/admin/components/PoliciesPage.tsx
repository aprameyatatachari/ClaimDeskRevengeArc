import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatDate, formatInr } from '@claimdesk/shared/format'

import { PageMessage } from '@/shared/components/PageMessage'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { adminKeys, fetchPolicies } from '../api'
import { PolicyForm } from './PolicyForm'
import { RowButton } from './RowButton'

/** Every policy, with a side panel to issue a new one or edit the one picked. */
export function PoliciesPage() {
  const policies = useQuery({ queryKey: adminKeys.policies, queryFn: fetchPolicies })
  const [selectedNo, setSelectedNo] = useState<string | null>(null)
  const selected = policies.data?.find((policy) => policy.policy_no === selectedNo) ?? null

  if (policies.isError)
    return (
      <PageMessage
        title="Policies didn't load"
        detail={policies.error.message}
        actionLabel="Try again"
        onAction={() => void policies.refetch()}
      />
    )
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="border-ink overflow-x-auto border-2">
        {policies.isPending ? (
          <Skeleton className="m-4 h-64" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Policy</TableHead>
                <TableHead>Holder</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead className="text-right">IDV</TableHead>
                <TableHead>Ends</TableHead>
                <TableHead className="text-right">Claims</TableHead>
                <TableHead>Account</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {policies.data.map((policy) => (
                <TableRow
                  key={policy.policy_no}
                  aria-current={policy.policy_no === selectedNo ? 'true' : undefined}
                  className="aria-[current=true]:bg-paper-2"
                >
                  <TableCell>
                    <RowButton onClick={() => setSelectedNo(policy.policy_no)}>
                      {policy.policy_no}
                    </RowButton>
                  </TableCell>
                  <TableCell>
                    {policy.holder_first_name}
                    <span className="text-graphite block text-xs">{policy.city}</span>
                  </TableCell>
                  <TableCell>
                    {policy.vehicle.make_model}
                    <span className="text-graphite block text-xs">{policy.vehicle.reg_no}</span>
                  </TableCell>
                  <TableCell className="tabular text-right">{formatInr(policy.idv_inr)}</TableCell>
                  <TableCell>{formatDate(policy.end_date)}</TableCell>
                  <TableCell className="tabular text-right">{policy.claims}</TableCell>
                  <TableCell className="text-graphite text-xs">
                    {policy.account?.email ?? 'No account'}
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
            onClick={() => setSelectedNo(null)}
          >
            Issue a new policy instead
          </Button>
        ) : null}
        <PolicyForm
          key={selected?.policy_no ?? 'new'}
          policy={selected}
          onDone={() => setSelectedNo(null)}
        />
      </div>
    </div>
  )
}
