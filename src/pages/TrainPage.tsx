import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DaySelector } from '../components/DaySelector'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { ExerciseAccordion } from '../components/ExerciseAccordion'
import { FreeSessionPanel } from '../components/FreeSessionPanel'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import { TodayCard } from '../components/TodayCard'
import { useAuth } from '../context/AuthContext'
import { useRestTimer } from '../context/RestTimerContext'
import { useToast } from '../context/ToastContext'
import {
  fetchExercises,
  fetchRoutineDays,
  fetchScheduledWorkouts,
  fetchSetLogsForSessions,
  fetchUserProfile,
  fetchWorkoutSessionsForDate,
} from '../db/queries'
import { useFreeSession } from '../hooks/useFreeSession'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import { useTrainSession } from '../hooks/useTrainSession'
import { buildDayEntry } from '../lib/calendar'
import { formatDateLong, formatTimer, todayISO } from '../lib/dates'
import type {
  Exercise,
  RoutineExercise,
  SetLog,
  TrainingMode,
} from '../types'

const SELECTED_DAY_KEY = 'gym-tracker:selected-day'
const MODE_KEY = 'gym-tracker:training-mode'

const linkButtonClass =
  'inline-flex min-h-12 items-center justify-center rounded-xl bg-lime-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-lime-300'

export function TrainPage() {
  const { toast } = useToast()
  const { user } = useAuth()
  const { startRest } = useRestTimer()
  const [searchParams, setSearchParams] = useSearchParams()

  const today = todayISO()

  const daysQuery = useSupabaseQuery(fetchRoutineDays, [])
  const exercisesQuery = useSupabaseQuery(fetchExercises, [])
  const profileQuery = useSupabaseQuery(fetchUserProfile, [])
  const scheduledQuery = useSupabaseQuery(fetchScheduledWorkouts, [])
  const todaySessionsQuery = useSupabaseQuery(
    () => fetchWorkoutSessionsForDate(today),
    [today],
  )

  const days = daysQuery.data
  const exercises = exercisesQuery.data
  const todaySessions = todaySessionsQuery.data

  const todaySessionIds = useMemo(
    () =>
      (todaySessions ?? [])
        .filter((session) => session.id != null)
        .map((session) => session.id!),
    [todaySessions],
  )
  const todayLogsQuery = useSupabaseQuery(
    () => fetchSetLogsForSessions(todaySessionIds),
    [todaySessionIds.join(',')],
  )

  const [selectedId, setSelectedId] = useState<string | null>(() =>
    localStorage.getItem(SELECTED_DAY_KEY),
  )
  const [mode, setMode] = useState<TrainingMode>(() =>
    localStorage.getItem(MODE_KEY) === 'free' ? 'free' : 'guided',
  )
  const [openExerciseId, setOpenExerciseId] = useState<string | null>(null)
  const [finishOpen, setFinishOpen] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const trainingRef = useRef<HTMLDivElement>(null)
  const appliedParams = useRef<string | null>(null)

  const free = useFreeSession(user?.id ?? null)
  const freeStart = free.start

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

  useEffect(() => {
    localStorage.setItem(MODE_KEY, mode)
  }, [mode])

  const selectedDay = useMemo(
    () => days?.find((day) => day.id === selectedId) ?? null,
    [days, selectedId],
  )

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>()
    for (const exercise of exercises ?? []) {
      if (exercise.id != null) map.set(exercise.id, exercise)
    }
    return map
  }, [exercises])

  const baseExercises = useMemo(() => {
    const result: { id: string; name: string }[] = []
    for (const item of selectedDay?.exercises ?? []) {
      const exercise = exerciseMap.get(item.exerciseId)
      if (exercise?.id != null) {
        result.push({ id: exercise.id, name: exercise.name })
      }
    }
    return result
  }, [selectedDay, exerciseMap])

  // Aplica los parámetros de entrada (calendario, "tarjeta de hoy"…) una sola
  // vez y los limpia para no interferir con la navegación normal.
  const paramsKey = searchParams.toString()
  useEffect(() => {
    if (paramsKey) return
    appliedParams.current = null
  }, [paramsKey])

  useEffect(() => {
    if (!paramsKey || !days || !exercises) return
    if (appliedParams.current === paramsKey) return

    const dayId = searchParams.get('day')
    const routine = dayId ? (days.find((day) => day.id === dayId) ?? null) : null
    const modeParam = searchParams.get('mode')

    if (routine?.id) setSelectedId(routine.id)
    if (modeParam === 'free' || modeParam === 'guided') setMode(modeParam)

    if (searchParams.get('start') === 'free') {
      const base: { id: string; name: string }[] = []
      for (const item of routine?.exercises ?? []) {
        const exercise = exerciseMap.get(item.exerciseId)
        if (exercise?.id != null) {
          base.push({ id: exercise.id, name: exercise.name })
        }
      }
      freeStart({
        routineDayId: routine?.id ?? null,
        routineName: routine?.name ?? 'Entrenamiento libre',
        exercises: base,
      })
    }

    appliedParams.current = paramsKey
    setSearchParams({}, { replace: true })

    if (routine?.id || searchParams.get('start') === 'free') {
      window.setTimeout(() => {
        trainingRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
      }, 120)
    }
  }, [
    paramsKey,
    searchParams,
    days,
    exercises,
    exerciseMap,
    freeStart,
    setSearchParams,
  ])

  const train = useTrainSession(selectedDay)
  const sessionLogs = train.logs

  const todayEntry = useMemo(
    () =>
      buildDayEntry(today, {
        scheduled: scheduledQuery.data ?? [],
        sessions: todaySessions ?? [],
        weeklyPlan: profileQuery.data?.weeklyPlan ?? {},
        routineDays: days ?? [],
      }),
    [today, scheduledQuery.data, todaySessions, profileQuery.data, days],
  )

  useEffect(() => {
    if (!train.session) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [train.session])

  const guidedElapsed = train.session
    ? Math.max(0, Math.floor((now - train.session.startedAt) / 1000))
    : 0

  const plannedSets =
    selectedDay?.exercises.reduce((total, item) => total + item.targetSets, 0) ??
    0
  const progress =
    plannedSets > 0 ? Math.min(1, sessionLogs.length / plannedSets) : 0

  const refreshToday = () => {
    todaySessionsQuery.refresh()
    scheduledQuery.refresh()
  }

  const scrollToTraining = () => {
    window.setTimeout(() => {
      trainingRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 60)
  }

  const startGuidedToday = () => {
    const activeSession = todaySessions?.find(
      (session) => session.status === 'active',
    )
    const routineId =
      activeSession?.routineDayId ??
      todayEntry.routineDayId ??
      selectedDay?.id ??
      days?.[0]?.id ??
      null
    if (routineId) setSelectedId(routineId)
    setMode('guided')
    scrollToTraining()
  }

  const startFreeToday = () => {
    if (free.session) {
      setMode('free')
      scrollToTraining()
      return
    }

    const routineId = todayEntry.routineDayId ?? selectedDay?.id ?? null
    const routine = days?.find((day) => day.id === routineId) ?? null
    const base: { id: string; name: string }[] = []
    for (const item of routine?.exercises ?? []) {
      const exercise = exerciseMap.get(item.exerciseId)
      if (exercise?.id != null) {
        base.push({ id: exercise.id, name: exercise.name })
      }
    }

    if (routineId) setSelectedId(routineId)
    freeStart({
      routineDayId: routine?.id ?? null,
      routineName: routine?.name ?? 'Entrenamiento libre',
      exercises: base,
    })
    setMode('free')
    scrollToTraining()
  }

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
      refreshToday()
      toast('Entrenamiento guardado', 'success')
    } catch {
      toast('No se pudo finalizar la sesión. Revisa tu conexión.', 'error')
    } finally {
      setFinishing(false)
    }
  }

  const mainError = daysQuery.error ?? exercisesQuery.error
  const todayError =
    profileQuery.error ??
    scheduledQuery.error ??
    todaySessionsQuery.error ??
    todayLogsQuery.error

  const initialLoading =
    (daysQuery.loading && days === undefined) ||
    (exercisesQuery.loading && exercises === undefined)

  const retry = () => {
    daysQuery.refresh()
    exercisesQuery.refresh()
  }

  return (
    <>
      <ScreenHeader title="Entrenar" subtitle={formatDateLong(today)} />

      {mainError ? (
        <ErrorState message={mainError} onRetry={retry} />
      ) : initialLoading ? (
        <InlineLoading message="Cargando rutinas…" />
      ) : (
        <>
          <TodayCard
            today={today}
            entry={todayEntry}
            sessions={todaySessions ?? []}
            logs={todayLogsQuery.data ?? []}
            freeActive={free.session != null}
            freeStartedAt={free.session?.startedAt}
            onStartGuided={startGuidedToday}
            onStartFree={startFreeToday}
            onResumeFree={() => {
              setMode('free')
              scrollToTraining()
            }}
          />

          {todayError && (
            <p className="mb-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">
              No se pudo cargar el estado del día: {todayError}
            </p>
          )}

          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1">
            {(
              [
                { value: 'guided', label: 'Guiado' },
                { value: 'free', label: 'Libre / Flexible' },
              ] as { value: TrainingMode; label: string }[]
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
                  mode === item.value
                    ? 'bg-lime-400 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {days && days.length > 0 && (
            <DaySelector
              days={days}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
          )}

          <div ref={trainingRef} className="scroll-mt-20">
            {mode === 'free' ? (
              <FreeSessionPanel
                free={free}
                exercises={exercises ?? []}
                exercisesLoading={
                  exercisesQuery.loading && exercises === undefined
                }
                exercisesError={exercisesQuery.error}
                onRefreshExercises={exercisesQuery.refresh}
                selectedDay={selectedDay}
                baseExercises={baseExercises}
                onSaved={refreshToday}
              />
            ) : !days || days.length === 0 ? (
              <EmptyState
                title="Sin rutinas todavía"
                description="Crea tu primer día de entrenamiento o empieza una sesión libre."
                action={
                  <Link to="/rutinas" className={linkButtonClass}>
                    Ir a Rutinas
                  </Link>
                }
              />
            ) : selectedDay ? (
              <>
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
                      <p className="mt-0.5 text-xl font-bold">
                        {selectedDay.name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {sessionLogs.length} de {plannedSets} series
                        completadas
                        {train.session
                          ? ` · ${formatTimer(guidedElapsed)}`
                          : ''}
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

                <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
                  {selectedDay.exercises.map((routineExercise) => {
                    const exercise = exerciseMap.get(
                      routineExercise.exerciseId,
                    )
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
                            current === exercise.id
                              ? null
                              : (exercise.id ?? null),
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
          </div>
        </>
      )}

      <ConfirmDialog
        open={finishOpen}
        title="¿Finalizar entrenamiento?"
        message={`Se guardarán las ${sessionLogs.length} series completadas de ${selectedDay?.name ?? 'la sesión'} y se marcará el día en el calendario.`}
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
