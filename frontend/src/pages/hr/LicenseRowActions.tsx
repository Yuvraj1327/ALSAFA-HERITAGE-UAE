import { Archive, ArchiveRestore, Eye, Pencil } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePermissions } from '@/auth/use-permissions'
import { RowActions } from '@/components/common/row-actions'
import { useArchiveLicense, useRestoreLicense } from '@/hooks/use-hr'
import type { License } from '@/schemas/hr'
import { LicenseDialog } from './LicenseDialog'
import { ActionDialog } from './shared'

/** Row menu of the Trade Licences list: the detail page's Edit dialog and archive / restore, nothing new. */
export function LicenseRowActions({ license }: { license: License }) {
  const { can } = usePermissions()
  const canUpdate = can('trade_licenses', 'update')
  const [mode, setMode] = useState<'edit' | 'archive' | 'restore' | null>(null)
  const archive = useArchiveLicense()
  const restore = useRestoreLicense()
  const close = (open: boolean) => !open && setMode(null)
  const label = `licence ${license.license_no}`

  return (
    <>
      <RowActions
        label={`Actions for ${label}`}
        actions={[
          { key: 'view', label: 'View details', icon: Eye, to: `/trade-licenses/${license.id}` },
          canUpdate &&
            !license.archived && {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onSelect: () => setMode('edit'),
            },
          canUpdate &&
            !license.archived && {
              key: 'archive',
              label: 'Archive',
              icon: Archive,
              destructive: true,
              onSelect: () => setMode('archive'),
            },
          canUpdate &&
            license.archived && {
              key: 'restore',
              label: 'Restore',
              icon: ArchiveRestore,
              onSelect: () => setMode('restore'),
            },
        ]}
      />
      {mode === 'edit' ? <LicenseDialog open onOpenChange={close} license={license} /> : null}
      {mode === 'archive' ? (
        <ActionDialog
          open
          onOpenChange={close}
          title={`Archive ${label}?`}
          description="Licences are never deleted. An archived licence is hidden from lists, fees due and alerts; its history stays. You can restore it later."
          destructive
          confirmLabel="Archive"
          onSubmit={async (v) => {
            await archive.mutateAsync({ id: license.id, reason: v.reason })
            toast.success('Licence archived')
          }}
        />
      ) : null}
      {mode === 'restore' ? (
        <ActionDialog
          open
          onOpenChange={close}
          title={`Restore ${label}?`}
          description="The licence is active again: back in lists, fees due and alerts. It cannot be restored while another active licence uses the same number."
          confirmLabel="Restore"
          onSubmit={async (v) => {
            await restore.mutateAsync({ id: license.id, reason: v.reason })
            toast.success('Licence restored')
          }}
        />
      ) : null}
    </>
  )
}
