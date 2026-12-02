import { Archive, ArchiveRestore, Eye, Pencil } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { usePermissions } from '@/auth/use-permissions'
import { ReasonDialog } from '@/components/common/reason-dialog'
import { RowActions } from '@/components/common/row-actions'
import { useArchiveTask, useRestoreTask } from '@/hooks/use-tasks'
import type { Task } from '@/schemas/tasks'
import { TaskDialog } from './TaskDialog'

/**
 * Row menu of the Tasks list: the detail page's Edit dialog and Archive / Restore. Editing needs `tasks:update`,
 * archiving and restoring need `tasks:manage` (both Owner only); an archived task is read-only, so it only offers
 * View and Restore.
 */
export function TaskRowActions({ task }: { task: Task }) {
  const { can } = usePermissions()
  const [mode, setMode] = useState<'edit' | 'archive' | 'restore' | null>(null)
  const archive = useArchiveTask()
  const restore = useRestoreTask()
  const manage = can('tasks', 'manage')

  return (
    <>
      <RowActions
        label={`Actions for task ${task.title}`}
        actions={[
          { key: 'view', label: 'View details', icon: Eye, to: `/tasks/${task.id}` },
          can('tasks', 'update') &&
            !task.archived && {
              key: 'edit',
              label: 'Edit',
              icon: Pencil,
              onSelect: () => setMode('edit'),
            },
          manage &&
            !task.archived && {
              key: 'archive',
              label: 'Archive',
              icon: Archive,
              destructive: true,
              onSelect: () => setMode('archive'),
            },
          manage &&
            task.archived && {
              key: 'restore',
              label: 'Restore',
              icon: ArchiveRestore,
              onSelect: () => setMode('restore'),
            },
        ]}
      />
      {mode === 'edit' ? (
        <TaskDialog open onOpenChange={(o) => !o && setMode(null)} task={task} />
      ) : null}
      <ReasonDialog
        open={mode === 'archive' || mode === 'restore'}
        onOpenChange={(o) => !o && setMode(null)}
        title={mode === 'restore' ? 'Restore this task?' : 'Archive this task?'}
        confirmLabel={mode === 'restore' ? 'Restore task' : 'Archive task'}
        destructive={mode !== 'restore'}
        isLoading={archive.isPending || restore.isPending}
        description={
          mode === 'restore'
            ? 'The task becomes active again and appears in the task list, alerts and dashboard counts.'
            : 'The task is hidden from the active list, alerts and overdue counts. Nothing is deleted: its history stays, it remains in reports, and you can restore it at any time.'
        }
        onSubmit={async (reason) => {
          if (mode === 'restore') {
            await restore.mutateAsync({ id: task.id, reason })
            toast.success('Task restored')
          } else {
            await archive.mutateAsync({ id: task.id, reason })
            toast.success('Task archived')
          }
        }}
      />
    </>
  )
}
