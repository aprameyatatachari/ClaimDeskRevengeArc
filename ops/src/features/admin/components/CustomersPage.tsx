import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { formatDate } from '@claimdesk/shared/format'

import { PageMessage } from '@/shared/components/PageMessage'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table'

import { adminKeys, fetchCustomers, type AdminCustomer } from '../api'
import { CustomerEditor } from './CustomerEditor'
import { NewCustomerForm } from './NewCustomerForm'
import { RowButton } from './RowButton'

function accountState(customer: AdminCustomer): string {
  if (!customer.is_active) return 'Switched off'
  return customer.is_locked ? 'Locked' : 'Active'
}

/** Every customer account, with a side panel to open one or look after the one picked. */
export function CustomersPage() {
  const customers = useQuery({ queryKey: adminKeys.customers, queryFn: fetchCustomers })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = customers.data?.find((customer) => customer.user_id === selectedId) ?? null

  if (customers.isError)
    return (
      <PageMessage
        title="Customer accounts didn't load"
        detail={customers.error.message}
        actionLabel="Try again"
        onAction={() => void customers.refetch()}
      />
    )
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="border-ink overflow-x-auto border-2">
        {customers.isPending ? (
          <Skeleton className="m-4 h-64" />
        ) : customers.data.length === 0 ? (
          <p className="text-graphite p-6 text-sm">No customer accounts yet. Open one here.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Policies</TableHead>
                <TableHead>Opened</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.data.map((customer) => (
                <TableRow
                  key={customer.user_id}
                  aria-current={customer.user_id === selectedId ? 'true' : undefined}
                  className="aria-[current=true]:bg-paper-2"
                >
                  <TableCell>
                    <RowButton onClick={() => setSelectedId(customer.user_id)}>
                      {customer.email}
                    </RowButton>
                  </TableCell>
                  <TableCell>{customer.full_name}</TableCell>
                  <TableCell className="tabular text-xs">
                    {customer.policy_nos.join(', ')}
                  </TableCell>
                  <TableCell>{formatDate(customer.created_at)}</TableCell>
                  <TableCell className="text-xs font-bold">{accountState(customer)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
      <div className="space-y-3">
        {selected ? (
          <>
            <Button
              variant="outline"
              className="border-ink w-full"
              onClick={() => setSelectedId(null)}
            >
              Open a new account instead
            </Button>
            <CustomerEditor
              key={`${selected.user_id}-${selected.full_name}-${selected.email}`}
              customer={selected}
              onDeleted={() => setSelectedId(null)}
            />
          </>
        ) : (
          <NewCustomerForm onCreated={setSelectedId} />
        )}
      </div>
    </div>
  )
}
