import { MoreHorizontal, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export interface RowAction {
  key: string
  label: string
  icon?: LucideIcon
  /** Opens a dialog, runs a mutation... Ignored when `to` is set. */
  onSelect?: () => void
  /** Navigates (a plain link, so it also works with middle-click / "open in new tab"). */
  to?: string
  destructive?: boolean
}

interface RowActionsProps {
  /** Accessible name of the trigger, e.g. "Actions for Ravi Kumar". */
  label: string
  /** Falsy entries are dropped, so callers can write `canEdit && {...}` (permission and state checks stay at the call site). */
  actions: (RowAction | false | null | undefined)[]
  className?: string
}

/**
 * The one row-action menu used by every list. It is deliberately a visible button labelled "Actions" (not a bare
 * icon), so it is easy to find on desktop and big enough to tap on a phone, where `DataTable` shows it in the
 * footer of each row's card. It only decides how actions are *shown*: each caller still checks the caller's
 * permission and the record's state, and the API checks both again.
 */
export function RowActions({ label, actions, className }: RowActionsProps) {
  const items = actions.filter((a): a is RowAction => Boolean(a))
  if (items.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" aria-label={label} className={className}>
          <MoreHorizontal aria-hidden /> Actions
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((a) => {
          const Icon = a.icon
          const body = (
            <>
              {Icon ? <Icon aria-hidden /> : null} {a.label}
            </>
          )
          const variant = a.destructive ? 'destructive' : 'default'
          return a.to ? (
            <DropdownMenuItem key={a.key} asChild variant={variant}>
              <Link to={a.to}>{body}</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={a.key} onSelect={a.onSelect} variant={variant}>
              {body}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
