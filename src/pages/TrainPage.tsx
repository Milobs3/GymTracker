import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DaySelector } from '../components/DaySelector'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { ExerciseAccordion } from '../components/ExerciseAccordion'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import { useRestTimer } from '../context/RestTimerContext'
import { useToast } from '../context/ToastContext'
import { fetchExercises, fetchRoutineDays } from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import { useTrainSession } from '../hooks/useTrainSession'
import { formatDateLong, todayISO } from '../lib/dates'
import type { Exercise, RoutineExercise, SetLog } from '../types'

const SELECTED_DAY_KEY = 'gym-tracker:selected-day'

const linkButtonClass =
  'inline-flex min-h-12 items-center justify-center rounded-xl bg-lime-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-lime-300'

export function TrainPage() {
  const { toast } = useToast()
  const { startRest } = useRestTimer()

  const daysQuery = useSupabaseQuery(fetchRoutineDays, [])
  const exercisesQuery = useSupabaseQuery(fetchExercises, [])

  const days = daysQuery.data
  const exercises = exercisesQuery.data

  const [selectedId, setSelectedId] = useState<string | null>(() =>
    localStorage.getItem(SELECTED_DAY_KEY),
  )
  const [openExerciseId, setOpenExerciseId] = useState<string | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)

  useEffect(() => {
    if (!days) return
    if (selectedId && days.some((day) => day.id === selectedId)) return
    setSelectedId(days[0]?.id ?? null)
  }, [days, selectedId])

  useEffect(() => {
    if (selectedId) {
      localStorage.setItem(SELECTED_DAY_KEY, selectedId)
    }
    setOpenExerciseId(null)
  }, [selectedId])

  const selectedDay = useMemo(
    () => days?.find((day) => day.id === selectedId) ?? null,
    [days, selectedId],
  )

  const train = useTrainSession(selectedDay)
  const sessionLogs = train.logs

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>()
    for (const exercise of exercises ?? []) {
      if (exercise.id != null) map.set(exercise.id, exercise)
    }
    return map
  }, [exercises])

  const plannedSets =
    selectedDay?.exercises.reduce((total, item) => total + item.targetSets, 0) ??
    0
  const progress =
    plannedSets > 0 ? Math.min(1, sessionLogs.length / plannedSets) : 0

  const handleCompleteSet = async (
    routineExercise: RoutineExercise,
    exercise: Exercise,
    setNumber: number,
    weightKg: number,
    reps: number,
  ) => {
    await train.completeSet(exercise, setNumber, weightKg, reps)
    startRest(routineExercise.restSeconds, exercise.name)
  }

  const handleUndoSet = async (log: SetLog) => {
    await train.undoSet(log)
  }

  const handleFinish = async () => {
    setFinishing(true)
    try {
      await train.finish()
      setFinishOpen(false)
      toast('Entrenamiento guardado', 'success')
    } catch {
      toast('No se pudo finalizar la sesión. Revisa tu conexión.', 'error')
    } finally {
      setFinishing(false)
    }
  }

  const queryError = daysQuery.error ?? exercisesQuery.error
  const initialLoading =
    (daysQuery.loading && days === undefined) ||
    (exercisesQuery.loading && exercises === undefined)

  const retry = () => {
    daysQuery.refresh()
    exercisesQuery.refresh()
  }

  return (
    <>
      <ScreenHeader title="Entrenar" subtitle={formatDateLong(todayISO())} />

      {queryError ? (
        <ErrorState message={queryError} onRetry={retry} />
      ) : initialLoading ? (
        <InlineLoading message="Cargando rutinas…" />
      ) : !days || days.length === 0 ? (
        <EmptyState
          title="Sin rutinas todavía"
          description="Crea tu primer día de entrenamiento para empezar a registrar series."
          action={
            <Link to="/rutinas" className={linkButtonClass}>
              Ir a Rutinas
            </Link>
          }
        />
      ) : selectedDay ? (
        <>
          <DaySelector
            days={days}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />

          <div className="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold tracking-wider text-lime-400 uppercase">
                  {train.loading
                    ? 'Comprobando sesión…'
                    : train.session
                      ? 'Sesión en curso'
                      : 'Listo para entrenar'}
                </p>
                <p className="mt-0.5 text-xl font-bold">{selectedDay.name}</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {sessionLogs.length} de {plannedSets} series completadas
                </p>
              </div>
              {train.session && sessionLogs.length > 0 && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setFinishOpen(true)}
                >
                  Finalizar
                </Button>
              )}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-lime-400 transition-all"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          </div>

          {train.error && (
            <div className="mb-4">
              <ErrorState message={train.error} onRetry={train.reload} />
            </div>
          )}

          <div className="space-y-3">
            {selectedDay.exercises.map((routineExercise) => {
              const exercise = exerciseMap.get(routineExercise.exerciseId)
              if (!exercise) return null
              const logs = sessionLogs.filter(
                (log) => log.exerciseId === exercise.id,
              )
              return (
                <ExerciseAccordion
                  key={routineExercise.exerciseId}
                  routineExercise={routineExercise}
                  exercise={exercise}
                  logs={logs}
                  sessionId={train.session?.id}
                  open={openExerciseId === exercise.id}
                  onToggleOpen={() =>
                    setOpenExerciseId((current) =>
                      current === exercise.id ? null : (exercise.id ?? null),
                    )
                  }
                  onCompleteSet={(setNumber, weightKg, reps) =>
                    handleCompleteSet(
                      routineExercise,
                      exercise,
                      setNumber,
                      weightKg,
                      reps,
                    )
                  }
                  onUndoSet={handleUndoSet}
                />
              )
            })}
          </div>

          {selectedDay.exercises.length === 0 && (
            <EmptyState
              title="Día vacío"
              description="Añade ejercicios a este día desde la pestaña Rutinas."
              action={
                <Link
                  to={`/rutinas/${selectedDay.id}`}
                  className={linkButtonClass}
                >
                  Editar rutina
                </Link>
              }
            />
          )}
        </>
      ) : (
        <p className="py-12 text-center text-sm text-zinc-500">
          Selecciona un día de rutina…
        </p>
      )}

      <ConfirmDialog
        open={finishOpen}
        title="¿Finalizar entrenamiento?"
        message={`Se guardarán las ${sessionLogs.length} series completadas de ${selectedDay?.name ?? 'la sesión'}.`}
        confirmLabel="Finalizar"
        busy={finishing}
        onConfirm={() => {
          void handleFinish()
        }}
        onCancel={() => setFinishOpen(false)}
      />
    </>
  )
}
