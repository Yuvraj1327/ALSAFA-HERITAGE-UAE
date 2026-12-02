import { Pencil, Plus, Power, PowerOff, Users } from 'lucide-react'
import { useState } from 'react'
import { Can } from '@/auth/permission-guards'
import { ActiveToggleDialog } from '@/components/common/active-toggle-dialog'
import { DataTable, type DataTableColumn } from '@/components/common/data-table'
import { StatusBadge } from '@/components/common/status-badge'
import { PageContainer } from '@/components/layout/page-container'
import { Button } from '@/components/ui/button'
import { useBranches } from '@/hooks/use-branches'
import { useUpdateUser, useUsers } from '@/hooks/use-users'
import type { UserProfile } from '@/schemas/users'
import { formatDateTime } from '@/utils/format'
import { toast } from 'sonner'
import { roleLabel } from '@/utils/user'
import { EditUserDialog } from './EditUserDialog'
import { UserDialog } from './UserDialog'

/** Owner-only user list; Owners can add and edit Branch Users (POST/PATCH /users). */
export function UsersPage() {
  const users = useUsers()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<UserProfile | null>(null)
  const [toggling, setToggling] = useState<UserProfile | null>(null)
  const updateUser = useUpdateUser()
  const branches = useBranches()
  const branchName = (id: string | null) =>
    id ? (branches.data?.find((b) => b.id === id)?.name ?? '—') : 'All branches'
  const columns: DataTableColumn<UserProfile>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (u) => <span className="font-medium">{u.full_name}</span>,
    },
    { key: 'role', header: 'Role', cell: (u) => roleLabel(u.role) },
    { key: 'branch', header: 'Branch', cell: (u) => branchName(u.branch_id) },
    {
      key: 'status',
      header: 'Status',
      cell: (u) => (
        <StatusBadge status={u.is_active ? 'success' : 'neutral'}>
          {u.is_active ? 'Active' : 'Inactive'}
        </StatusBadge>
      ),
    },
    { key: 'created', header: 'Created', cell: (u) => formatDateTime(u.created_at) },
    {
      key: 'actions',
      header: 'Actions',
      kind: 'actions',
      cell: (u) =>
        u.role === 'branch' ? (
          <Can module="user_management" action="update">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditing(u)}
              aria-label={`Edit user ${u.full_name}`}
            >
              <Pencil aria-hidden /> Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setToggling(u)}
              aria-label={`${u.is_active ? 'Deactivate' : 'Activate'} user ${u.full_name}`}
            >
              {u.is_active ? <PowerOff aria-hidden /> : <Power aria-hidden />}
              {u.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </Can>
        ) : null,
    },
  ]
  return (
    <PageContainer
      title="User Management"
      description="Accounts and the branch each one belongs to."
      actions={
        <Can module="user_management" action="create">
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden /> New Branch User
          </Button>
        </Can>
      }
    >
      <DataTable
        caption="Users"
        rows={users.data}
        isLoading={users.isLoading}
        error={users.error}
        onRetry={() => void users.refetch()}
        getRowId={(u) => u.user_id}
        columns={columns}
        emptyIcon={Users}
        emptyTitle="No users found"
      />
      <UserDialog open={adding} onOpenChange={setAdding} />
      <ActiveToggleDialog
        open={toggling !== null}
        onOpenChange={(o) => !o && setToggling(null)}
        deactivating={toggling?.is_active ?? true}
        title={
          toggling?.is_active
            ? `Deactivate ${toggling.full_name}?`
            : `Activate ${toggling?.full_name ?? ''}?`
        }
        description={
          toggling?.is_active
            ? 'This account can no longer sign in or open anything. Nothing is deleted: their reports, orders and history stay, and you can activate the account again.'
            : 'This account can sign in again.'
        }
        onConfirm={async () => {
          if (!toggling) return
          await updateUser.mutateAsync({
            id: toggling.user_id,
            body: { is_active: !toggling.is_active },
          })
          toast.success(toggling.is_active ? 'User deactivated' : 'User activated')
        }}
      />
      <EditUserDialog user={editing} onOpenChange={(o) => !o && setEditing(null)} />
    </PageContainer>
  )
}
