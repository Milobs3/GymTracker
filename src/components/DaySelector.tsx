import type { RoutineDay } from '../types'

interface DaySelectorProps {
  days: RoutineDay[]
  selectedId: string | null
  onSelect: (id: string) => void
}

export function DaySelector({ days, selectedId, onSelect }: DaySelectorProps) {
  return (
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {days.map((day) => {
        const active = day.id === selectedId
        return (
          <button
            key={day.id}
            type="button"
            onClick={() => day.id != null && onSelect(day.id)}
            className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ${
              active
                ? 'border-lime-400 bg-lime-400 text-zinc-950'
                : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
            }`}
          >
            {day.name}
          </button>
        )
      })}
    </div>
  )
}
