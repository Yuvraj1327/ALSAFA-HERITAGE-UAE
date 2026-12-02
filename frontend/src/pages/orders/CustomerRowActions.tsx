import { Archive, ArchiveRestore, Eye, Pencil } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePermissions } from '@/auth/use-permissions'
import { ReasonDialog } from '@/components/common/reason-dialog'
import { RowActions } from '@/components/common/row-actions'
import { useArchiveCustomer, useRestoreCustomer } from '@/hooks/use-orders'
import type { Customer } from '@/schemas/orders'
import { CustomerDialog } from './CustomerDialog'
import { aed } from './order-format'

/**
 * Row menu of the Customers list: the detail page's Edit dialog and Archive / Restore (all need `customers:update`;
 * a Branch User only ever sees their own branch's customers, and the API checks the branch again).
 */
export function CustomerRowActions({ customer }: { customer: Customer }) {
  const { can } = usePermissions()
  const canUpdate = can('customers', 'update')
  const [mode, setMode] = useState<'edit' | 'archive' | 'restore' | null>(null)
  const archive = useArchiveCustomer()
  const restore = useRestoreCustomer()
  const archiving = mode === 'archive' || mode === 'restore'

  return (
    <>
      <RowActions
        label={`Actions for customer ${customer.name}`}
        actions={[
          { key: 'view', label: 'View details', icon: Eye, to: `/customers/${customer.id}` },
          canUpdate &&
            !customer.archived && {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onSelect: () => setMode('edit'),
            },
          canUpdate &&
            !customer.archived && {
              key: 'archive',
              label: 'Archive',
              icon: Archive,
              destructive: true,
              onSelect: () => setMode('archive'),
            },
          canUpdate &&
            customer.archived && {
              key: 'restore',
              label: 'Restore',
              icon: ArchiveRestore,
              onSelect: () => setMode('restore'),
            },
        ]}
      />
      {mode === 'edit' ? (
        <CustomerDialog open onOpenChange={(o) => !o && setMode(null)} customer={customer} />
      ) : null}
      <ReasonDialog
        open={archiving}
        onOpenChange={(o) => !o && setMode(null)}
        title={mode === 'restore' ? 'Restore this customer?' : 'Archive this customer?'}
        confirmLabel={mode === 'restore' ? 'Restore customer' : 'Archive customer'}
        destructive={mode !== 'restore'}
        isLoading={archive.isPending || restore.isPending}
        description={
          mode === 'restore'
            ? `${customer.name} becomes active again and can get new orders.`
            : `${customer.name} is hidden from customer lists and cannot get new orders. All ${customer.order_count} order(s) and their payments stay exactly as they are${Number(customer.outstanding) > 0 ? `, including the outstanding ${aed(customer.outstanding)}` : ''}. ${customer.open_orders > 0 ? `This customer has ${customer.open_orders} open order(s): the server will refuse until they are delivered or cancelled.` : ''}`
        }
        onSubmit={async (reason) => {
          if (mode === 'restore') {
            await restore.mutateAsync({ id: customer.id, reason })
            toast.success('Customer restored')
          } else {
            await archive.mutateAsync({ id: customer.id, reason })
            toast.success('Customer archived')
          }
        }}
      />
    </>
  )
}
