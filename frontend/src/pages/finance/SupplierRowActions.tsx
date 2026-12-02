import { Eye, Pencil, Power, PowerOff } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePermissions } from '@/auth/use-permissions'
import { ActiveToggleDialog } from '@/components/common/active-toggle-dialog'
import { RowActions } from '@/components/common/row-actions'
import { useUpdateSupplier } from '@/hooks/use-finance'
import type { Supplier } from '@/schemas/finance'
import { SupplierDialog } from './SupplierDialog'
import { supplierActiveBody } from './supplier-active'

/** Row menu of the Suppliers list: View, Edit (the detail page's dialog) and Deactivate / Activate (same update call). */
export function SupplierRowActions({ supplier }: { supplier: Supplier }) {
  const { can } = usePermissions()
  const canUpdate = can('suppliers', 'update')
  const [mode, setMode] = useState<'edit' | 'toggle' | null>(null)
  const update = useUpdateSupplier()
  const deactivating = supplier.is_active

  return (
    <>
      <RowActions
        label={`Actions for supplier ${supplier.name}`}
        actions={[
          { key: 'view', label: 'View ledger', icon: Eye, to: `/suppliers/${supplier.id}` },
          canUpdate && {
            key: 'edit',
            label: 'Edit',
            icon: Pencil,
            onSelect: () => setMode('edit'),
          },
          canUpdate && {
            key: 'toggle',
            label: deactivating ? 'Deactivate' : 'Activate',
            icon: deactivating ? PowerOff : Power,
            destructive: deactivating,
            onSelect: () => setMode('toggle'),
          },
        ]}
      />
      {mode === 'edit' ? (
        <SupplierDialog
          open
          onOpenChange={(o) => !o && setMode(null)}
          supplier={supplier}
          openingEditable={false}
        />
      ) : null}
      {mode === 'toggle' ? (
        <ActiveToggleDialog
          open
          onOpenChange={(o) => !o && setMode(null)}
          deactivating={deactivating}
          title={deactivating ? `Deactivate ${supplier.name}?` : `Activate ${supplier.name}?`}
          description={
            deactivating
              ? 'An inactive supplier cannot take new dues and is not offered in new daily reports. Its ledger, payments and balance stay exactly as they are, and you can activate it again at any time.'
              : 'The supplier can take new dues and is offered in daily reports again.'
          }
          onConfirm={async () => {
            await update.mutateAsync({
              id: supplier.id,
              body: supplierActiveBody(supplier, !deactivating),
            })
            toast.success(deactivating ? 'Supplier deactivated' : 'Supplier activated')
          }}
        />
      ) : null}
    </>
  )
}
