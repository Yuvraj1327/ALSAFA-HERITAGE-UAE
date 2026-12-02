import { Ban, Eye, Pencil } from 'lucide-react'
import { useState } from 'react'
import { usePermissions } from '@/auth/use-permissions'
import { RowActions } from '@/components/common/row-actions'
import type { Agreement } from '@/schemas/rentals'
import { AgreementDialog } from './AgreementDialog'
import { TerminateDialog } from './TerminateDialog'

/**
 * Row menu of the Rental agreements list. Edit (`rentals_cheques:update`) and Terminate (`rentals_cheques:manage`,
 * Owner only) reuse the detail page's dialogs and, like the detail page, are offered only while the agreement is
 * still open (stored status "Active"). Termination is final and never touches cheques or balances.
 */
export function AgreementRowActions({ agreement }: { agreement: Agreement }) {
  const { can } = usePermissions()
  const [mode, setMode] = useState<'edit' | 'terminate' | null>(null)
  const open = agreement.stored_status === 'Active'
  const name = `${agreement.branch_name} · ${agreement.landlord}`

  return (
    <>
      <RowActions
        label={`Actions for agreement ${name}`}
        actions={[
          { key: 'view', label: 'View details', icon: Eye, to: `/rentals/${agreement.id}` },
          open &&
            can('rentals_cheques', 'update') && {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onSelect: () => setMode('edit'),
            },
          open &&
            can('rentals_cheques', 'manage') && {
              key: 'terminate',
              label: 'Terminate',
              icon: Ban,
              destructive: true,
              onSelect: () => setMode('terminate'),
            },
        ]}
      />
      {mode === 'edit' ? (
        <AgreementDialog open onOpenChange={(o) => !o && setMode(null)} agreement={agreement} />
      ) : null}
      {mode === 'terminate' ? (
        <TerminateDialog open onOpenChange={(o) => !o && setMode(null)} agreement={agreement} />
      ) : null}
    </>
  )
}
