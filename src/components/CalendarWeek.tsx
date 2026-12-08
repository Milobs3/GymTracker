import {
  buildWeekDays,
  WEEKDAY_LABELS,
  type DayEntry,
} from '../lib/calendar'
import { formatDateShort, toISODate } from '../lib/dates'
import { StatusIcon } from './CalendarMonth'

interface CalendarWeekProps {
  weekDate: Date
  today: string
  entries: Map<string, DayEntry>
  onSelectDate: (date: string) => void
}

export function CalendarWeek({
  weekDate,
  today,
  entries,
  onSelectDate,
}: CalendarWeekProps) {
  const days = buildWeekDays(weekDate)

  return (
    <div className="space-y-2 md:grid md:grid-cols-7 md:gap-2 md:space-y-0">
      {days.map((date, index) => {
        const iso = toISODate(date)
        const entry = entries.get(iso)
        const status = entry?.status ?? 'rest'
        const isToday = iso === today

        return (
          <button
            key={iso}
            type="button"
            onClick={() => onSelectDate(iso)}
            className={`flex w-full min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-colors md:min-h-44 md:flex-col md:items-stretch md:gap-1 ${
              weekStatusClasses(status)
            } ${isToday ? 'ring-2 ring-lime-400/70' : ''}`}
          >
            <div className="flex w-14 shrink-0 flex-col items-center md:w-auto md:flex-row md:items-center md:justify-between">
              <span className="text-[10px] font-semibold tracking-wide text-zinc-500 uppercase">
                {WEEKDAY_LABELS[index]}
              </span>
              <span
                className={`text-xl font-bold tabular-nums md:text-2xl ${
                  isToday ? 'text-lime-400' : 'text-zinc-200'
                }`}
              >
                {date.getDate()}
              </span>
            </div>

            <div className="min-w-0 flex-1 md:mt-2">
              <div className="flex items-center gap-2">
                <StatusIcon status={status} />
                <p className="truncate text-sm font-semibold">
                  {entry?.routineName ?? statusLabel(status)}
                </p>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-500 md:hidden">
                {formatDateShort(iso)}
                {entry && entry.completedSessions.length > 0
                  ? ` · ${entry.completedSessions.length} sesión(es)`
                  : ''}
              </p>
              <p className="mt-2 hidden text-[11px] leading-relaxed text-zinc-500 md:block">
                {statusLabel(status)}
                {entry && entry.completedSessions.length > 0
                  ? ` · ${entry.completedSessions.length} sesión(es)`
                  : ''}
              </p>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function weekStatusClasses(status: DayEntry['status']): string {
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
