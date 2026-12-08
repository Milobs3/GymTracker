import { CheckIcon } from './icons'
import { Spinner } from './Spinner'

interface SetInputRowProps {
  setNumber: number
  weight: string
  reps: string
  done: boolean
  targetReps: string
  busy: boolean
  onChangeWeight: (value: string) => void
  onChangeReps: (value: string) => void
  onToggle: () => void
}

export function SetInputRow({
  setNumber,
  weight,
  reps,
  done,
  targetReps,
  busy,
  onChangeWeight,
  onChangeReps,
  onToggle,
}: SetInputRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-5 text-center text-xs font-medium text-zinc-500 tabular-nums">
        {setNumber}
      </span>
      <div className="grid flex-1 grid-cols-2 gap-2">
        <input
          type="text"
          inputMode="decimal"
          enterKeyHint="next"
          autoComplete="off"
          value={weight}
          disabled={done || busy}
          onChange={(event) => onChangeWeight(event.target.value)}
          placeholder="kg"
          aria-label={`Peso de la serie ${setNumber}`}
          className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/80 px-2 text-center text-lg font-semibold text-zinc-100 tabular-nums outline-none placeholder:text-sm placeholder:font-normal placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20 disabled:border-transparent disabled:bg-zinc-800/40 disabled:text-zinc-400"
        />
        <input
          type="text"
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          value={reps}
          disabled={done || busy}
          onChange={(event) => onChangeReps(event.target.value)}
          placeholder={targetReps}
          aria-label={`Repeticiones de la serie ${setNumber}`}
          className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/80 px-2 text-center text-lg font-semibold text-zinc-100 tabular-nums outline-none placeholder:text-sm placeholder:font-normal placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20 disabled:border-transparent disabled:bg-zinc-800/40 disabled:text-zinc-400"
        />
      </div>
      <button
        type="button"
        onClick={onToggle}
        disabled={busy}
        aria-pressed={done}
        aria-label={done ? `Desmarcar serie ${setNumber}` : `Completar serie ${setNumber}`}
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition-colors ${
          done
            ? 'border-lime-400/40 bg-lime-400/15 text-lime-400'
            : 'border-zinc-700 bg-zinc-800 text-zinc-400 hover:border-lime-400/50 hover:text-lime-400'
        }`}
      >
        {busy ? <Spinner className="h-5 w-5" /> : <CheckIcon className="h-6 w-6" />}
      </button>
    </div>
  )
}
