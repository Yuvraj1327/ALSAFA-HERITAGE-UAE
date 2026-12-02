import { Ban, Eye, Pencil } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePermissions } from '@/auth/use-permissions'
import { ReasonDialog } from '@/components/common/reason-dialog'
import { RowActions } from '@/components/common/row-actions'
import { useCancelOrder } from '@/hooks/use-orders'
import type { OrderRow } from '@/schemas/orders'

/** Same rules as the server (backend/app/core/orders.py): Delivered / Cancelled orders are closed; these can still be cancelled. */
const CLOSED = ['Delivered', 'Cancelled']
const CANCELLABLE = ['New', 'Scheduled', 'Picked Up', 'Processing', 'Ready']

/**
 * Row menu of the Orders list. Edit opens the existing edit page (`orders:update`, open orders only); Cancel uses the
 * existing cancel call with its reason (`orders:manage`, Owner only). These checks only decide what is shown: the
 * server re-checks the permission, the branch and the order's state on every call.
 */
export function OrderRowActions({ order }: { order: OrderRow }) {
  const { can } = usePermissions()
  const [cancelling, setCancelling] = useState(false)
  const cancel = useCancelOrder(order.id)

  return (
    <>
      <RowActions
        label={`Actions for order ${order.order_no}`}
        actions={[
          { key: 'view', label: 'View details', icon: Eye, to: `/orders/${order.id}` },
          !CLOSED.includes(order.status) &&
            can('orders', 'update') && {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              to: `/orders/${order.id}/edit`,
            },
          CANCELLABLE.includes(order.status) &&
            can('orders', 'manage') && {
              key: 'cancel',
              label: 'Cancel order',
              icon: Ban,
              destructive: true,
              onSelect: () => setCancelling(true),
            },
        ]}
      />
      <ReasonDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={`Cancel order ${order.order_no}?`}
        description="The order and its payments are kept for the record. A cancelled order cannot be reopened."
        confirmLabel="Cancel order"
        isLoading={cancel.isPending}
        onSubmit={async (reason) => {
          await cancel.mutateAsync(reason)
          toast.success('Order cancelled')
        }}
      />
    </>
  )
}
