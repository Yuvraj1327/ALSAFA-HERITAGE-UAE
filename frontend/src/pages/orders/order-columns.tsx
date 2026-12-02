import { Link } from 'react-router-dom'
import type { DataTableColumn } from '@/components/common/data-table'
import type { OrderRow } from '@/schemas/orders'
import { formatDateTime } from '@/utils/format'
import { aed } from './order-format'
import { OrderRowActions } from './OrderRowActions'
import { OrderStatusBadge, PaymentStatusBadge } from './order-ui'

/** Date on one line, time below it, so a timestamp never wraps mid-date. */
function renderWhen(iso: string | null | undefined) {
  const text = formatDateTime(iso)
  const at = text.lastIndexOf(', ')
  if (at < 0) return <span className="text-muted-foreground">{text}</span>
  return (
    <div className="grid whitespace-nowrap">
      <span>{text.slice(0, at)}</span>
      <span className="text-xs text-muted-foreground">{text.slice(at + 2)}</span>
    </div>
  )
}

/** Same wording everywhere an order is listed, so the dashboard, search and operations screens agree. */
export function orderColumns(opts: {
  showBranch: boolean
  /** Add the row-action menu (Orders list only). */
  rowActions?: boolean
}): DataTableColumn<OrderRow>[] {
  const cols: DataTableColumn<OrderRow>[] = [
    {
      key: 'order_no',
      header: 'Order',
      className: 'whitespace-nowrap',
      cell: (o) => (
        <div className="grid">
          <Link
            to={`/orders/${o.id}`}
            className="font-medium text-primary underline-offset-2 hover:underline"
          >
            {o.order_no}
          </Link>
          {o.overdue ? (
            <span className="text-xs font-medium text-destructive">
              {o.overdue === 'pickup' ? 'Pickup overdue' : 'Delivery overdue'}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (o) => (
        <div className="grid">
          <span>{o.customer_name}</span>
          <span className="text-xs text-muted-foreground">
            {o.mobile}
            {o.area ? ` · ${o.area}` : ''}
          </span>
        </div>
      ),
    },
  ]
  if (opts.showBranch) cols.push({ key: 'branch', header: 'Branch', cell: (o) => o.branch_name })
  cols.push(
    {
      key: 'service',
      header: 'Service',
      cell: (o) => `${o.category} · ${o.service_type}`,
    },
    { key: 'pickup', header: 'Pickup', cell: (o) => renderWhen(o.pickup_at) },
    { key: 'delivery', header: 'Delivery', cell: (o) => renderWhen(o.delivery_at) },
    { key: 'status', header: 'Status', cell: (o) => <OrderStatusBadge status={o.status} /> },
    {
      key: 'payment',
      header: 'Payment',
      cell: (o) => <PaymentStatusBadge status={o.payment_status} />,
    },
    { key: 'total', header: 'Total', align: 'right', cell: (o) => aed(o.final_payable) },
    { key: 'outstanding', header: 'Outstanding', align: 'right', cell: (o) => aed(o.outstanding) },
  )
  if (opts.rowActions)
    cols.push({
      key: 'actions',
      header: 'Actions',
      kind: 'actions',
      cell: (o) => <OrderRowActions order={o} />,
    })
  return cols
}
