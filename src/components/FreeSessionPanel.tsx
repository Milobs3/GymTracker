import { useEffect, useMemo, useState } from 'react'
import { useToast } from '../context/ToastContext'
import { createExercise } from '../db/queries'
import type {
  FreeExercise,
  FreeSessionController,
} from '../hooks/useFreeSession'
import { collectChanges } from '../hooks/useFreeSession'
import { formatDuration, formatTimer } from '../lib/dates'
import { messageForDataError } from '../lib/errors'
import { formatKg, parseReps, parseWeight } from '../lib/numbers'
import type { Exercise, RoutineDay } from '../types'
import { Button } from './Button'
import { ConfirmDialog } from './ConfirmDialog'
import { ExercisePickerSheet } from './ExercisePickerSheet'
import { Sheet } from './Sheet'
import {
  ClockIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from './icons'

const inputClass =
  'h-11 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/80 px-2 text-center text-sm font-semibold text-zinc-100 tabular-nums outline-none placeholder:text-xs placeholder:font-normal placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20'

interface FreeSessionPanelProps {
  free: FreeSessionController
  exercises: Exercise[]
  exercisesLoading: boolean
  exercisesError: string | null
  onRefreshExercises: () => void
  selectedDay: RoutineDay | null
  baseExercises: { id: string; name: string }[]
  onSaved: () => void
}

export function FreeSessionPanel({
  free,
  exercises,
  exercisesLoading,
  exercisesError,
  onRefreshExercises,
  selectedDay,
  baseExercises,
  onSaved,
}: FreeSessionPanelProps) {
  const { toast } = useToast()
  const session = free.session
  const startedAt = session?.startedAt ?? null

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (startedAt == null) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [startedAt])

  const [pickerOpen, setPickerOpen] = useState(false)
  const [replaceKey, setReplaceKey] = useState<string | null>(null)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [finishedAt, setFinishedAt] = useState<number | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const changes = useMemo(
    () => (session ? collectChanges(session.exercises) : []),
    [session],
  )

  const totalSets =
    session?.exercises.reduce((total, item) => total + item.sets.length, 0) ?? 0

  const elapsed = session
    ? Math.max(0, Math.floor(((finishedAt ?? now) - session.startedAt) / 1000))
    : 0

  const startFree = (withRoutine: boolean) => {
    if (!withRoutine) {
      free.start({
        routineDayId: null,
        routineName: 'Entrenamiento libre',
        exercises: [],
      })
      return
    }

    free.start({
      routineDayId: selectedDay?.id ?? null,
      routineName: selectedDay?.name ?? 'Entrenamiento libre',
      exercises: baseExercises,
    })
  }

  const openAddPicker = () => {
    setReplaceKey(null)
    setPickerOpen(true)
  }

  const openReplacePicker = (key: string) => {
    setReplaceKey(key)
    setPickerOpen(true)
  }

  const handlePick = (exercise: Exercise) => {
    if (exercise.id == null) return
    if (replaceKey) {
      free.replaceExercise(replaceKey, {
        id: exercise.id,
        name: exercise.name,
      })
      toast(`Ejercicio cambiado por ${exercise.name}`, 'success')
    } else {
      free.addExercise({ id: exercise.id, name: exercise.name })
    }
    setPickerOpen(false)
    setReplaceKey(null)
  }

  const handleCreateExercise = async (name: string, muscleGroup?: string) => {
    const created = await createExercise({ name, muscleGroup })
    onRefreshExercises()
    return created
  }

  const handleOpenSummary = () => {
    if (totalSets === 0) {
      toast('Añade al menos una serie antes de finalizar', 'error')
      return
    }
    setFinishedAt(Date.now())
    setSummaryOpen(true)
  }

  const handleSave = async () => {
    if (!finishedAt) return
    setSaving(true)
    try {
      await free.save(finishedAt)
      setSummaryOpen(false)
      setFinishedAt(null)
      toast('Entrenamiento guardado en el historial', 'success')
      onSaved()
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDiscard = () => {
    free.discard()
    setSummaryOpen(false)
    setFinishedAt(null)
    setDiscardOpen(false)
    toast('Sesión descartada. No se ha guardado nada.', 'success')
  }

  if (!session) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-400/15 text-lime-400">
            <ClockIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-bold">Modo libre</p>
            <p className="text-xs text-zinc-500">
              Registra sobre la marcha, sin series predefinidas
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-zinc-400">
          El cronómetro empieza al iniciar. Puedes añadir series, ejercicios
          extra y reemplazar cualquier ejercicio. Nada se guarda hasta que
          confirmes el resumen final.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button
            variant="primary"
            className="flex-1"
            onClick={() => startFree(true)}
          >
            <ClockIcon className="h-4 w-4" />
            Iniciar {selectedDay ? `con ${selectedDay.name}` : 'entrenamiento'}
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => startFree(false)}
          >
            Empezar vacío
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-3">
        <div className="overflow-hidden rounded-2xl border border-lime-400/25 bg-zinc-900">
          <div className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-wider text-lime-400 uppercase">
                Sesión libre en curso
              </p>
              <p className="mt-0.5 truncate text-xl font-bold">
                {session.routineName}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {session.exercises.length} ejercicios · {totalSets} series
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums">
                {formatTimer(elapsed)}
              </p>
              <p className="text-[10px] text-zinc-500">duración</p>
            </div>
          </div>
          <div className="flex gap-2 border-t border-zinc-800 p-3">
            <Button
              variant="primary"
              className="flex-1"
              onClick={handleOpenSummary}
            >
              Finalizar entrenamiento
            </Button>
            <Button
              variant="ghost"
              onClick={() => setDiscardOpen(true)}
              aria-label="Descartar sesión"
            >
              <TrashIcon className="h-4 w-4" />
              Descartar
            </Button>
          </div>
        </div>

        <div className="space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
          {session.exercises.map((item) => (
            <FreeExerciseCard
              key={item.key}
              item={item}
              onAddSet={(weightKg, reps) =>
                free.addSet(item.key, weightKg, reps)
              }
              onRemoveSet={(setId) => free.removeSet(item.key, setId)}
              onReplace={() => openReplacePicker(item.key)}
              onRemove={() => free.removeExercise(item.key)}
            />
          ))}
        </div>

        {session.exercises.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-800 px-4 py-8 text-center text-sm text-zinc-500">
            Añade tu primer ejercicio para empezar a registrar series.
          </div>
        )}

        <button
          type="button"
          onClick={openAddPicker}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 text-sm font-semibold text-zinc-400 hover:border-lime-400/50 hover:text-lime-400"
        >
          <PlusIcon className="h-4 w-4" />
          Añadir ejercicio extra
        </button>

        {free.error && (
          <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {free.error}
          </p>
        )}
      </div>

      <ExercisePickerSheet
        open={pickerOpen}
        title={replaceKey ? 'Reemplazar ejercicio' : 'Añadir ejercicio'}
        exercises={exercises}
        loading={exercisesLoading}
        error={exercisesError}
        onRetry={onRefreshExercises}
        onClose={() => {
          setPickerOpen(false)
          setReplaceKey(null)
        }}
        onSelect={handlePick}
        onCreate={handleCreateExercise}
      />

      <Sheet
        open={summaryOpen}
        onClose={() => {
          setSummaryOpen(false)
          setFinishedAt(null)
        }}
        title="Resumen de la sesión"
      >
        <SummaryContent
          routineName={session.routineName}
          durationSeconds={elapsed}
          exercises={session.exercises}
          changes={changes}
        />

        <div className="mt-5 flex flex-col gap-2">
          <Button
            variant="primary"
            onClick={() => {
              void handleSave()
            }}
            disabled={saving}
          >
            {saving ? 'Guardando…' : 'Confirmar y guardar'}
          </Button>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setSummaryOpen(false)
                setFinishedAt(null)
              }}
              disabled={saving}
            >
              Volver
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => {
                setSummaryOpen(false)
                setDiscardOpen(true)
              }}
              disabled={saving}
            >
              Descartar
            </Button>
          </div>
          <p className="text-center text-[11px] text-zinc-600">
            Solo se guarda al confirmar. Descartar no escribe nada en la base de
            datos.
          </p>
        </div>
      </Sheet>

      <ConfirmDialog
        open={discardOpen}
        title="¿Descartar sesión?"
        message="Se perderán las series de esta sesión y no se escribirá nada en el historial."
        confirmLabel="Descartar"
        danger
        onConfirm={handleDiscard}
        onCancel={() => setDiscardOpen(false)}
      />
    </>
  )
}

function SummaryContent({
  routineName,
  durationSeconds,
  exercises,
  changes,
}: {
  routineName: string
  durationSeconds: number
  exercises: FreeExercise[]
  changes: { from: string; to: string }[]
}) {
  const totalSets = exercises.reduce(
    (total, item) => total + item.sets.length,
    0,
  )
  const totalReps = exercises.reduce(
    (total, item) =>
      total + item.sets.reduce((sum, set) => sum + set.reps, 0),
    0,
  )
  const volume = exercises.reduce(
    (total, item) =>
      total +
      item.sets.reduce((sum, set) => sum + set.weightKg * set.reps, 0),
    0,
  )

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-lime-400/25 bg-lime-400/[0.06] p-4">
        <p className="text-[11px] font-semibold tracking-wider text-lime-400 uppercase">
          {routineName}
        </p>
        <p className="mt-1 text-3xl font-bold tabular-nums">
          {formatDuration(durationSeconds)}
        </p>
        <p className="mt-1 text-xs text-zinc-400 tabular-nums">
          {totalSets} series · {totalReps} repeticiones · {formatKg(volume)} kg
          de volumen
        </p>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
          Por ejercicio
        </p>
        <div className="space-y-2">
          {exercises.map((item) => {
            const reps = item.sets.reduce((sum, set) => sum + set.reps, 0)
            return (
              <div
                key={item.key}
                className="rounded-xl border border-zinc-800 bg-zinc-950/40 px-3 py-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-semibold">
                    {item.exerciseName}
                  </p>
                  <p className="shrink-0 text-xs text-zinc-400 tabular-nums">
                    {item.sets.length} series · {reps} reps
                  </p>
                </div>
                {item.sets.length > 0 && (
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-500 tabular-nums">
                    {item.sets.map((set) => (
                      <span key={set.id}>
                        {formatKg(set.weightKg)} kg × {set.reps}
                      </span>
                    ))}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {changes.length > 0 && (
        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Cambios realizados
          </p>
          <div className="space-y-1.5">
            {changes.map((change) => (
              <p
                key={`${change.from}-${change.to}`}
                className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200"
              >
                Cambiaste <strong>{change.from}</strong> por{' '}
                <strong>{change.to}</strong>
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function FreeExerciseCard({
  item,
  onAddSet,
  onRemoveSet,
  onReplace,
  onRemove,
}: {
  item: FreeExercise
  onAddSet: (weightKg: number, reps: number) => void
  onRemoveSet: (setId: string) => void
  onReplace: () => void
  onRemove: () => void
}) {
  const { toast } = useToast()
  const [weight, setWeight] = useState('')
  const [reps, setReps] = useState('')

  const handleAdd = () => {
    const weightValue = parseWeight(weight)
    const repsValue = parseReps(reps)
    if (weightValue == null) {
      toast('Introduce un peso válido', 'error')
      return
    }
    if (repsValue == null || repsValue <= 0) {
      toast('Introduce las repeticiones', 'error')
      return
    }
    onAddSet(weightValue, repsValue)
    setWeight('')
    setReps('')
  }

  const replaced = item.originalName != null && item.originalName !== item.exerciseName

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{item.exerciseName}</p>
          <p className="mt-0.5 text-xs text-zinc-500">
            {item.sets.length} series
            {replaced ? ` · reemplaza a ${item.originalName}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onReplace}
          className="flex min-h-9 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-lime-400 hover:bg-lime-400/10"
          aria-label={`Reemplazar ${item.exerciseName}`}
        >
          <RefreshIcon className="h-3.5 w-3.5" />
          Reemplazar
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
          aria-label={`Quitar ${item.exerciseName}`}
        >
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>

      {item.sets.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {item.sets.map((set, index) => (
            <div
              key={set.id}
              className="flex items-center gap-2 rounded-xl bg-zinc-950/50 px-3 py-2 text-sm tabular-nums"
            >
              <span className="w-5 text-center text-xs text-zinc-500">
                {index + 1}
              </span>
              <span className="flex-1 font-semibold">
                {formatKg(set.weightKg)} kg
              </span>
              <span className="text-zinc-400">× {set.reps}</span>
              <button
                type="button"
                onClick={() => onRemoveSet(set.id)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                aria-label={`Eliminar serie ${index + 1}`}
              >
                <TrashIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
          placeholder="kg"
          aria-label={`Peso de nueva serie de ${item.exerciseName}`}
          className={inputClass}
        />
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={reps}
          onChange={(event) => setReps(event.target.value)}
          placeholder="reps"
          aria-label={`Repeticiones de nueva serie de ${item.exerciseName}`}
          className={inputClass}
        />
        <button
          type="button"
          onClick={handleAdd}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime-400 text-zinc-950 hover:bg-lime-300"
          aria-label="Agregar serie"
        >
          <PlusIcon className="h-5 w-5" />
        </button>
      </div>
      <button
        type="button"
        onClick={handleAdd}
        className="mt-2 text-[11px] font-semibold text-lime-400"
      >
        + Agregar serie
      </button>
    </div>
  )
}
