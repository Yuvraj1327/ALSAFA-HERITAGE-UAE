import { Inbox, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title: string
  description?: string
  icon?: LucideIcon
  action?: ReactNode
  /** Slim horizontal layout (icon beside the text) that takes a fraction of the height. */
  compact?: boolean
  className?: string
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  if (compact) {
    return (
      <div
        className={cn(
          'flex items-center gap-3 rounded-xl border border-dashed bg-card px-4 py-3',
          className,
        )}
      >
        <div className="shrink-0 rounded-full bg-secondary p-2 text-primary">
          <Icon className="size-4" aria-hidden />
        </div>
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold">{title}</span>
          {description ? <span className="text-muted-foreground"> · {description}</span> : null}
        </p>
        {action}
      </div>
    )
  }
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card px-6 py-10 text-center',
        className,
      )}
    >
      <div className="rounded-full bg-secondary p-3 text-primary">
        <Icon className="size-6" aria-hidden />
      </div>
      <div className="space-y-1">
        <p className="font-semibold">{title}</p>
        {description ? (
          <p className="max-w-md text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  )
}
