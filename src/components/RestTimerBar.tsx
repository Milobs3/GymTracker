import { useRestTimer } from '../context/RestTimerContext'
import { formatClock } from '../lib/dates'

export function RestTimerBar() {
  const { isRunning, remaining, total, label, addTime, skip } = useRestTimer()

  if (!isRunning) return null

  const progress = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0

  return (
    <div className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-40 px-3 md:bottom-4">
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-lime-400/25 bg-zinc-900/95 shadow-xl shadow-black/50 backdrop-blur md:max-w-lg">
        <div className="h-1 bg-zinc-800">
          <div
            className="h-full bg-lime-400 transition-[width] duration-300"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <div className="flex items-center gap-2 p-3">
          <div className="min-w-0 flex-1 pl-1">
            <p className="truncate text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
              Descanso{label ? ` · ${label}` : ''}
            </p>
            <p className="text-2xl leading-tight font-bold tabular-nums">
              {formatClock(remaining)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => addTime(-15)}
            className="h-11 rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-bold text-zinc-200 active:bg-zinc-700"
          >
            −15s
          </button>
          <button
            type="button"
            onClick={() => addTime(15)}
            className="h-11 rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-xs font-bold text-zinc-200 active:bg-zinc-700"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={skip}
            className="h-11 rounded-xl bg-lime-400 px-3 text-xs font-bold text-zinc-950 active:bg-lime-500"
          >
            Omitir
          </button>
        </div>
      </div>
    </div>
  )
}
