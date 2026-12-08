import type { ReactNode } from 'react'
import { Button } from './Button'

interface ErrorStateProps {
  message: string
  onRetry?: () => void
  action?: ReactNode
}

export function ErrorState({ message, onRetry, action }: ErrorStateProps) {
  return (
    <div className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4 text-center">
      <p className="text-sm text-red-300">{message}</p>
      {(onRetry || action) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry}>
              Reintentar
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  )
}
