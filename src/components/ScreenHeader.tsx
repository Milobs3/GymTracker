import type { ReactNode } from 'react'
import { ChevronLeftIcon } from './icons'

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  action?: ReactNode
  onBack?: () => void
}

export function ScreenHeader({
  title,
  subtitle,
  action,
  onBack,
}: ScreenHeaderProps) {
  return (
    <header className="sticky top-0 z-30 -mx-4 mb-5 border-b border-zinc-900 bg-zinc-950/90 px-4 pt-[calc(0.9rem+env(safe-area-inset-top))] pb-3 backdrop-blur md:-mx-6 md:px-6 md:pt-5">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="-ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            aria-label="Volver"
          >
            <ChevronLeftIcon className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold tracking-tight">{title}</h1>
          {subtitle && (
            <p className="truncate text-xs text-zinc-500">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
    </header>
  )
}
