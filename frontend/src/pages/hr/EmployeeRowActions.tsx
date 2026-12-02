import { Archive, ArchiveRestore, Eye, Pencil } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePermissions } from '@/auth/use-permissions'
import { RowActions } from '@/components/common/row-actions'
import { useArchiveEmployee, useRestoreEmployee } from '@/hooks/use-hr'
import type { Employee } from '@/schemas/hr'
import { EmployeeDialog } from './EmployeeDialog'
import { ActionDialog } from './shared'

/**
 * Row menu of the Employees list. It only re-uses what the detail page already does: the same Edit dialog and the
 * same archive / restore mutations. Archived employees are read-only, so they only offer View and Restore.
 */
export function EmployeeRowActions({ employee }: { employee: Employee }) {
  const { can } = usePermissions()
  const canUpdate = can('employees', 'update')
  const [mode, setMode] = useState<'edit' | 'archive' | 'restore' | null>(null)
  const archive = useArchiveEmployee()
  const restore = useRestoreEmployee()
  const close = (open: boolean) => !open && setMode(null)

  return (
    <>
      <RowActions
        label={`Actions for ${employee.full_name}`}
        actions={[
          { key: 'view', label: 'View details', icon: Eye, to: `/employees/${employee.id}` },
          canUpdate &&
            !employee.archived && {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onSelect: () => setMode('edit'),
            },
          canUpdate &&
            !employee.archived && {
              key: 'archive',
              label: 'Archive',
              icon: Archive,
              destructive: true,
              onSelect: () => setMode('archive'),
            },
          canUpdate &&
            employee.archived && {
              key: 'restore',
              label: 'Restore',
              icon: ArchiveRestore,
              onSelect: () => setMode('restore'),
            },
        ]}
      />
      {mode === 'edit' ? <EmployeeDialog open onOpenChange={close} employee={employee} /> : null}
      {mode === 'archive' ? (
        <ActionDialog
          open
          onOpenChange={close}
          title={`Archive ${employee.full_name}?`}
          description="Employees are never deleted. An archived employee is hidden from lists, payroll and alerts, and the record stays in the history. You can restore it later."
          destructive
          confirmLabel="Archive"
          onSubmit={async (v) => {
            await archive.mutateAsync({ id: employee.id, reason: v.reason })
            toast.success('Employee archived')
          }}
        />
      ) : null}
      {mode === 'restore' ? (
        <ActionDialog
          open
          onOpenChange={close}
          title={`Restore ${employee.full_name}?`}
          description={`The employee becomes active again: back in lists, payroll and alerts. The archive reason ("${employee.archive_reason ?? '—'}") stays in the history.`}
          confirmLabel="Restore"
          onSubmit={async (v) => {
            await restore.mutateAsync({ id: employee.id, reason: v.reason })
            toast.success('Employee restored')
          }}
        />
      ) : null}
    </>
  )
}
