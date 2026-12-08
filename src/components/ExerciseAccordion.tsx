import { useEffect, useState } from 'react'
import { useToast } from '../context/ToastContext'
import { getLastPerformance } from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import { formatSessionDate } from '../lib/dates'
import { formatKg, parseReps, parseWeight } from '../lib/numbers'
import type { Exercise, RoutineExercise, SetLog } from '../types'
import { ChevronDownIcon } from './icons'
import { SetInputRow } from './SetInputRow'

interface DraftSet {
  weight: string
  reps: string
}

interface ExerciseAccordionProps {
  routineExercise: RoutineExercise
  exercise: Exercise
  logs: SetLog[]
  sessionId?: string
  open: boolean
  onToggleOpen: () => void
  onCompleteSet: (
    setNumber: number,
    weightKg: number,
    reps: number,
  ) => Promise<void>
  onUndoSet: (log: SetLog) => Promise<void>
}

function emptyDraft(count: number): DraftSet[] {
  return Array.from({ length: count }, () => ({ weight: '', reps: '' }))
}

export function ExerciseAccordion({
  routineExercise,
  exercise,
  logs,
  sessionId,
  open,
  onToggleOpen,
  onCompleteSet,
  onUndoSet,
}: ExerciseAccordionProps) {
  const { toast } = useToast()
  const [draft, setDraft] = useState<DraftSet[]>(() =>
    emptyDraft(routineExercise.targetSets),
  )
  const [busySet, setBusySet] = useState<number | null>(null)

  const { targetSets, targetReps, restSeconds } = routineExercise

  useEffect(() => {
    setDraft((current) =>
      Array.from(
        { length: targetSets },
        (_, index) => current[index] ?? { weight: '', reps: '' },
      ),
    )
  }, [targetSets])

  const lastQuery = useSupabaseQuery(
    () =>
      exercise.id == null
        ? Promise.resolve(null)
        : getLastPerformance(exercise.id, sessionId),
    [exercise.id, sessionId],
  )
  const last = lastQuery.data
  const lastLoading = lastQuery.loading && last === undefined

  const doneBySet = new Map<number, SetLog>()
  for (const log of logs) doneBySet.set(log.setNumber, log)

  const doneCount = doneBySet.size

  const updateDraft = (index: number, patch: Partial<DraftSet>) => {
    setDraft((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    )
  }

  const handleAutofill = () => {
    if (!last || last.logs.length === 0) {
      toast('No hay registros previos de este ejercicio')
      return
    }

    const source = last.logs
    setDraft(
      Array.from({ length: targetSets }, (_, index) => {
        const reference = source[index] ?? source[source.length - 1]
        return {
          weight: formatKg(reference.weightKg),
          reps: String(reference.reps),
        }
      }),
    )
    toast('Valores de la última sesión', 'success')
  }

  const handleToggle = async (index: number) => {
    if (busySet != null) return
    const setNumber = index + 1
    const existing = doneBySet.get(setNumber)

    if (existing) {
      setDraft((current) =>
        current.map((row, rowIndex) =>
          rowIndex === index
            ? {
                weight: formatKg(existing.weightKg),
                reps: String(existing.reps),
              }
            : row,
        ),
      )
      setBusySet(setNumber)
      try {
        await onUndoSet(existing)
      } catch {
        toast('No se pudo deshacer la serie. Revisa tu conexión.', 'error')
      } finally {
        setBusySet(null)
      }
      return
    }

    const row = draft[index]
    const weight = parseWeight(row?.weight ?? '')
    const reps = parseReps(row?.reps ?? '')

    if (weight == null) {
      toast('Introduce un peso válido', 'error')
      return
    }
    if (reps == null || reps <= 0) {
      toast('Introduce las repeticiones', 'error')
      return
    }

    setBusySet(setNumber)
    try {
      await onCompleteSet(setNumber, weight, reps)
    } catch {
      toast(
        'No se pudo guardar la serie. Revisa tu conexión e inténtalo de nuevo.',
        'error',
      )
    } finally {
      setBusySet(null)
    }
  }

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-zinc-900 transition-colors ${
        open ? 'border-zinc-700' : 'border-zinc-800'
      }`}
    >
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        aria-expanded={open}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{exercise.name}</p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {targetSets} series · {targetReps} reps · {restSeconds}s
          </p>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
            doneCount === targetSets
              ? 'bg-lime-400/15 text-lime-400'
              : 'bg-zinc-800 text-zinc-400'
          }`}
        >
          {doneCount}/{targetSets}
        </span>
        <ChevronDownIcon
          className={`h-5 w-5 shrink-0 text-zinc-500 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        className={
          open ? 'border-t border-zinc-800 px-4 pt-3 pb-4' : 'hidden'
        }
      >
        <div className="mb-3 rounded-xl bg-zinc-950/60 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
              Última vez
            </p>
            <button
              type="button"
              onClick={handleAutofill}
              disabled={!last}
              className="text-xs font-semibold text-lime-400 disabled:text-zinc-600"
            >
              Autocompletar
            </button>
          </div>

          {lastLoading ? (
            <p className="mt-1 text-sm text-zinc-500">Cargando referencia…</p>
          ) : lastQuery.error ? (
            <p className="mt-1 text-sm text-red-300">{lastQuery.error}</p>
          ) : last == null ? (
            <p className="mt-1 text-sm text-zinc-500">
              Sin registros previos. ¡A por la primera!
            </p>
          ) : (
            <>
              <p className="mt-0.5 text-xs text-zinc-500">
                {formatSessionDate(last.sessionDate)}
              </p>
              <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm font-medium text-zinc-300 tabular-nums">
                {last.logs.map((log) => (
                  <span key={log.id}>
                    {formatKg(log.weightKg)} kg × {log.reps}
                  </span>
                ))}
              </p>
            </>
          )}
        </div>

        <div className="mb-1.5 flex gap-2 pl-7 text-[10px] font-medium tracking-wide text-zinc-600 uppercase">
          <span className="flex-1">Peso (kg)</span>
          <span className="flex-1">Reps</span>
          <span className="w-12" />
        </div>

        <div className="space-y-2">
          {Array.from({ length: targetSets }, (_, index) => {
            const setNumber = index + 1
            const log = doneBySet.get(setNumber)
            const row = draft[index] ?? { weight: '', reps: '' }
            return (
              <SetInputRow
                key={setNumber}
                setNumber={setNumber}
                weight={log ? formatKg(log.weightKg) : row.weight}
                reps={log ? String(log.reps) : row.reps}
                done={log != null}
                targetReps={targetReps}
                busy={busySet === setNumber}
                onChangeWeight={(value) => updateDraft(index, { weight: value })}
                onChangeReps={(value) => updateDraft(index, { reps: value })}
                onToggle={() => {
                  void handleToggle(index)
                }}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
