import {
  buildMonthGrid,
  isSameMonth,
  WEEKDAY_LABELS,
  type DayEntry,
} from '../lib/calendar'
import { toISODate } from '../lib/dates'
import { CheckIcon, XIcon } from './icons'

interface CalendarMonthProps {
  monthDate: Date
  today: string
  entries: Map<string, DayEntry>
  onSelectDate: (date: string) => void
}

export function CalendarMonth({
  monthDate,
  today,
  entries,
  onSelectDate,
}: CalendarMonthProps) {
  const days = buildMonthGrid(monthDate)

  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-1 text-center text-[10px] font-semibold tracking-wide text-zinc-600 uppercase md:text-[11px]"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 md:gap-2">
        {days.map((date) => {
          const iso = toISODate(date)
          const entry = entries.get(iso)
          const outside = !isSameMonth(date, monthDate)
          const isToday = iso === today
          const status = entry?.status ?? 'rest'

          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className={`relative flex min-h-14 min-w-0 flex-col items-stretch rounded-xl border p-1.5 text-left transition-colors md:min-h-24 md:p-2 ${
                outside ? 'opacity-35' : ''
              } ${statusClasses(status)} ${
                isToday ? 'ring-2 ring-lime-400/70' : ''
              }`}
              aria-label={`${date.toLocaleDateString('es-ES')} · ${statusLabel(status)}${entry?.routineName ? ` · ${entry.routineName}` : ''}`}
            >
              <div className="flex items-start justify-between gap-1">
                <span
                  className={`text-xs font-semibold tabular-nums md:text-sm ${
                    isToday ? 'text-lime-400' : 'text-zinc-300'
                  }`}
                >
                  {date.getDate()}
                </span>
                <StatusIcon status={status} />
              </div>
              {entry?.routineName && (
                <span className="mt-auto hidden truncate text-[10px] leading-tight text-zinc-400 md:block">
                  {entry.routineName}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function StatusIcon({ status }: { status: DayEntry['status'] }) {
  if (status === 'completed') {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-lime-400 text-zinc-950">
        <CheckIcon className="h-2.5 w-2.5" />
      </span>
    )
  }
  if (status === 'scheduled') {
    return <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-lime-400" />
  }
  if (status === 'cancelled') {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-red-400/40 bg-red-400/10 text-red-300">
        <XIcon className="h-2.5 w-2.5" />
      </span>
    )
  }
  return null
}

function statusClasses(status: DayEntry['status']): string {
  if (status === 'completed') {
    return 'border-lime-400/30 bg-lime-400/[0.07] hover:bg-lime-400/[0.12]'
  }
  if (status === 'scheduled') {
    return 'border-zinc-700 bg-zinc-900 hover:border-zinc-500'
  }
  if (status === 'cancelled') {
    return 'border-red-500/20 bg-red-500/[0.04] hover:bg-red-500/[0.08]'
  }
  return 'border-zinc-800 bg-zinc-950/40 hover:border-zinc-700 hover:bg-zinc-900/60'
}

function statusLabel(status: DayEntry['status']): string {
  if (status === 'completed') return 'Completado'
  if (status === 'scheduled') return 'Programado'
  if (status === 'cancelled') return 'Cancelado'
  return 'Descanso'
}
