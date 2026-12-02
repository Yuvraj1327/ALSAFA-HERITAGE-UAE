import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { EmptyState } from '@/components/common/empty-state'
import { ErrorState } from '@/components/common/error-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useMediaQuery } from '@/hooks/use-media-query'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export interface DataTableColumn<T> {
  key: string
  header: string
  cell: (row: T) => ReactNode
  /** Right-align numbers (AED amounts) so digits line up. */
  align?: 'left' | 'right'
  className?: string
  /**
   * `'actions'` marks the row-action column. On phones it becomes the footer of the row's card, so the buttons are
   * always visible and need no sideways scrolling. A column headed "Actions" is treated the same way.
   */
  kind?: 'actions'
}

const isActionsColumn = <T,>(c: DataTableColumn<T>) =>
  c.kind === 'actions' || c.header.trim().toLowerCase() === 'actions'

/** Below this width (px) a table is shown as a list of cards. Matches the app's `md` breakpoint. */
const TABLE_MIN_WIDTH = '(min-width: 768px)'

interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  rows: T[] | undefined
  getRowId: (row: T) => string
  /** Accessible table name (screen readers announce it). */
  caption: string
  isLoading?: boolean
  error?: unknown
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyIcon?: LucideIcon
  /** Slim one-row empty state, for pages that stack several tables (most of which are often empty). */
  emptyCompact?: boolean
  skeletonRows?: number
  className?: string
}

/**
 * Presentational table with loading, error and empty states. On screens from 768px up it is a normal table (wide
 * tables scroll inside their own container, never the page). On phones every row becomes a card: the first column is
 * the card title, the other columns are label/value pairs and the Actions column is the footer, so nothing is hidden
 * off-screen. Sorting, paging and filtering are added by the modules that need them.
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  caption,
  isLoading = false,
  error,
  onRetry,
  emptyTitle = 'Nothing to show',
  emptyDescription,
  emptyIcon,
  emptyCompact = false,
  skeletonRows = 4,
  className,
}: DataTableProps<T>) {
  const wide = useMediaQuery(TABLE_MIN_WIDTH, true)
  if (error) return <ErrorState error={error} onRetry={onRetry} />
  if (!isLoading && (!rows || rows.length === 0)) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        icon={emptyIcon}
        compact={emptyCompact}
      />
    )
  }
  if (!wide) {
    return (
      <CardList
        columns={columns}
        rows={rows}
        getRowId={getRowId}
        caption={caption}
        isLoading={isLoading}
        skeletonRows={skeletonRows}
        className={className}
      />
    )
  }
  return (
    <div className={cn('overflow-hidden rounded-xl border border-sky-100 bg-card', className)}>
      <Table aria-busy={isLoading || undefined}>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map((c) => (
              <TableHead
                key={c.key}
                scope="col"
                className={cn(c.align === 'right' && 'text-right', c.className)}
              >
                {c.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading
            ? Array.from({ length: skeletonRows }, (_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  {columns.map((c) => (
                    <TableCell key={c.key}>
                      <Skeleton className="h-4 w-full max-w-32" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            : (rows ?? []).map((row) => (
                <TableRow key={getRowId(row)}>
                  {columns.map((c) => (
                    <TableCell
                      key={c.key}
                      className={cn(
                        c.align === 'right' && 'tabular text-right whitespace-nowrap',
                        c.className,
                      )}
                    >
                      {c.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
        </TableBody>
      </Table>
    </div>
  )
}

function CardList<T>({
  columns,
  rows,
  getRowId,
  caption,
  isLoading,
  skeletonRows,
  className,
}: Pick<DataTableProps<T>, 'columns' | 'rows' | 'getRowId' | 'caption' | 'className'> & {
  isLoading: boolean
  skeletonRows: number
}) {
  const actions = columns.find(isActionsColumn)
  const fields = columns.filter((c) => !isActionsColumn(c))
  const title = fields[0]
  const rest = fields.slice(1)
  return (
    <ul
      aria-label={caption}
      aria-busy={isLoading || undefined}
      className={cn('grid gap-3', className)}
    >
      {isLoading
        ? Array.from({ length: skeletonRows }, (_, i) => (
            <li key={i} className="space-y-2 rounded-xl border border-sky-100 bg-card p-4">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-3/4" />
            </li>
          ))
        : (rows ?? []).map((row) => (
            <li
              key={getRowId(row)}
              className="rounded-xl border border-sky-100 bg-card p-4 shadow-card"
            >
              {title ? <div className="font-medium break-words">{title.cell(row)}</div> : null}
              {rest.length > 0 ? (
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  {rest.map((c) => (
                    <div key={c.key} className="min-w-0">
                      <dt className="text-xs font-medium text-muted-foreground">{c.header}</dt>
                      <dd className={cn('break-words', c.align === 'right' && 'tabular')}>
                        {c.cell(row)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              {actions ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 empty:hidden">
                  {actions.cell(row)}
                </div>
              ) : null}
            </li>
          ))}
    </ul>
  )
}
