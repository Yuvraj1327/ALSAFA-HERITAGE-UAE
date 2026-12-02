import { useState, type ReactNode } from 'react'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { toApiError } from '@/lib/errors'

interface ActiveToggleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** true = the record is being deactivated (red button), false = it is being activated again. */
  deactivating: boolean
  title: string
  description: ReactNode
  /** Runs the existing update call. Throw to keep the dialog open and show the server's message. */
  onConfirm: () => Promise<void>
}

/** Confirmation for Deactivate / Activate. Nothing is deleted; the server message (if any) is shown inside the dialog. */
export function ActiveToggleDialog({
  open,
  onOpenChange,
  deactivating,
  title,
  description,
  onConfirm,
}: ActiveToggleDialogProps) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const close = (next: boolean) => {
    if (!next) setError(null)
    onOpenChange(next)
  }
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={close}
      title={title}
      destructive={deactivating}
      confirmLabel={deactivating ? 'Deactivate' : 'Activate'}
      isLoading={busy}
      onConfirm={async () => {
        setError(null)
        setBusy(true)
        try {
          await onConfirm()
          close(false)
        } catch (e) {
          setError(toApiError(e).message)
        } finally {
          setBusy(false)
        }
      }}
      description={
        <div className="space-y-2 text-left text-sm">
          <div>{description}</div>
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      }
    />
  )
}
