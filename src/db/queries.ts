import { supabase } from '../lib/supabase'
import { toISODate, todayISO } from '../lib/dates'
import type {
  Exercise,
  ExerciseChange,
  LastPerformance,
  PersonalRecord,
  RoutineDay,
  RoutineExercise,
  ScheduledWorkout,
  ScheduleStatus,
  SetLog,
  TrainingMode,
  UserProfile,
  WeeklyPlan,
  WorkoutSession,
} from '../types'
import {
  exerciseToRow,
  routineDayToRow,
  scheduledWorkoutToRow,
  setLogToRow,
  toExercise,
  toISOString,
  toMillis,
  toRoutineDay,
  toScheduledWorkout,
  toSetLog,
  toUserProfile,
  toWorkoutSession,
  type ExerciseRow,
  type RoutineDayRow,
  type ScheduledWorkoutRow,
  type SetLogRow,
  type UserProfileRow,
  type WorkoutSessionRow,
} from './mappers'

function throwIf(error: unknown): void {
  if (error) throw error
}

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  throwIf(error)
  if (!data.user) throw new Error('No hay una sesión activa.')
  return data.user.id
}

/** Inicio y fin (ISO) del día local indicado, para filtrar timestamptz. */
function localDayBounds(date: string): { start: string; end: string } {
  const [year, month, day] = date.split('-').map(Number)
  const start = new Date(year, month - 1, day)
  const end = new Date(year, month - 1, day + 1)
  return { start: start.toISOString(), end: end.toISOString() }
}

function startOfTodayISO(): string {
  const now = new Date()
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).toISOString()
}

/* ------------------------------ Perfil corporal --------------------------- */

export async function fetchUserProfile(): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .maybeSingle()

  throwIf(error)
  return data ? toUserProfile(data as UserProfileRow) : null
}

/**
 * Crea o actualiza el perfil. Solo se envían las claves presentes para no
 * pisar datos existentes (por ejemplo, al cambiar solo el plan semanal).
 */
export async function upsertUserProfile(patch: {
  weightKg?: number
  heightCm?: number
  age?: number | null
  goal?: string | null
  weeklyPlan?: WeeklyPlan
}): Promise<UserProfile> {
  const userId = await currentUserId()
  const row: Record<string, unknown> = {
    user_id: userId,
    updated_at: toISOString(Date.now()),
  }

  if (patch.weightKg !== undefined) row.weight_kg = patch.weightKg
  if (patch.heightCm !== undefined) row.height_cm = patch.heightCm
  if (patch.age !== undefined) row.age = patch.age
  if (patch.goal !== undefined) row.goal = patch.goal
  if (patch.weeklyPlan !== undefined) row.weekly_plan = patch.weeklyPlan

  const { data, error } = await supabase
    .from('user_profiles')
    .upsert(row, { onConflict: 'user_id' })
    .select('*')
    .single()

  throwIf(error)
  return toUserProfile(data as UserProfileRow)
}

/* ---------------------------- Planificación ------------------------------- */

export async function fetchScheduledWorkouts(): Promise<ScheduledWorkout[]> {
  const { data, error } = await supabase
    .from('scheduled_workouts')
    .select('*')
    .order('scheduled_date', { ascending: true })

  throwIf(error)
  return ((data ?? []) as ScheduledWorkoutRow[]).map(toScheduledWorkout)
}

export async function createScheduledWorkout(input: {
  routineDayId: string | null
  routineName: string
  date: string
  status?: ScheduleStatus
  mode?: TrainingMode
  sessionId?: string | null
}): Promise<ScheduledWorkout> {
  const { data, error } = await supabase
    .from('scheduled_workouts')
    .insert(
      scheduledWorkoutToRow({
        routineDayId: input.routineDayId,
        routineName: input.routineName,
        date: input.date,
        status: input.status ?? 'scheduled',
        mode: input.mode ?? 'guided',
        sessionId: input.sessionId ?? null,
        updatedAt: Date.now(),
      }),
    )
    .select('*')
    .single()

  throwIf(error)
  return toScheduledWorkout(data as ScheduledWorkoutRow)
}

export async function updateScheduledWorkout(
  id: string,
  patch: {
    date?: string
    status?: ScheduleStatus
    routineDayId?: string | null
    routineName?: string
    mode?: TrainingMode
    sessionId?: string | null
  },
): Promise<void> {
  const row: Record<string, unknown> = {
    updated_at: toISOString(Date.now()),
  }
  if (patch.date !== undefined) row.scheduled_date = patch.date
  if (patch.status !== undefined) row.status = patch.status
  if (patch.routineDayId !== undefined) row.routine_day_id = patch.routineDayId
  if (patch.routineName !== undefined) row.routine_name = patch.routineName
  if (patch.mode !== undefined) row.mode = patch.mode
  if (patch.sessionId !== undefined) row.session_id = patch.sessionId

  const { error } = await supabase
    .from('scheduled_workouts')
    .update(row)
    .eq('id', id)

  throwIf(error)
}

export async function deleteScheduledWorkout(id: string): Promise<void> {
  const { error } = await supabase
    .from('scheduled_workouts')
    .delete()
    .eq('id', id)

  throwIf(error)
}

/**
 * Reprograma un entrenamiento a otra fecha. Si la fecha original era una
 * ocurrencia implícita del plan semanal, deja una marca cancelada para que no
 * vuelva a aparecer como pendiente.
 */
export async function moveScheduledWorkout(input: {
  sourceId?: string | null
  sourceDate: string
  targetDate: string
  routineDayId: string | null
  routineName: string
  sourceIsImplicit: boolean
}): Promise<void> {
  const { data, error } = await supabase
    .from('scheduled_workouts')
    .select('*')
    .eq('scheduled_date', input.targetDate)

  throwIf(error)
  const target = (data as ScheduledWorkoutRow[] | null)?.find(
    (row) => row.status !== 'completed',
  )

  if (target) {
    await updateScheduledWorkout(target.id, {
      date: input.targetDate,
      routineDayId: input.routineDayId,
      routineName: input.routineName,
      status: 'scheduled',
    })
  } else {
    await createScheduledWorkout({
      routineDayId: input.routineDayId,
      routineName: input.routineName,
      date: input.targetDate,
      status: 'scheduled',
    })
  }

  if (input.sourceId) {
    if (input.sourceId !== target?.id) {
      await deleteScheduledWorkout(input.sourceId)
    }
  } else if (input.sourceIsImplicit) {
    await createScheduledWorkout({
      routineDayId: input.routineDayId,
      routineName: input.routineName,
      date: input.sourceDate,
      status: 'cancelled',
    })
  }
}

/**
 * Marca como completado el entrenamiento planificado de una fecha. Si la
 * fecha era una ocurrencia implícita del plan semanal, crea la fila.
 */
export async function completeScheduledWorkout(input: {
  date: string
  sessionId: string
  routineDayId: string | null
  routineName: string
  mode: TrainingMode
}): Promise<void> {
  const { data, error } = await supabase
    .from('scheduled_workouts')
    .select('*')
    .eq('scheduled_date', input.date)
    .order('updated_at', { ascending: false })
    .limit(1)

  throwIf(error)
  const existing = (data as ScheduledWorkoutRow[] | null)?.[0]

  if (existing) {
    const { error: updateError } = await supabase
      .from('scheduled_workouts')
      .update({
        status: 'completed',
        session_id: input.sessionId,
        mode: input.mode,
        updated_at: toISOString(Date.now()),
      })
      .eq('id', existing.id)

    throwIf(updateError)
    return
  }

  await createScheduledWorkout({
    routineDayId: input.routineDayId,
    routineName: input.routineName,
    date: input.date,
    status: 'completed',
    mode: input.mode,
    sessionId: input.sessionId,
  })
}

/* ------------------------------- Ejercicios ------------------------------ */

export async function fetchExercises(): Promise<Exercise[]> {
  const { data, error } = await supabase
    .from('exercises')
    .select('*')
    .order('name', { ascending: true })

  throwIf(error)
  return ((data ?? []) as ExerciseRow[]).map(toExercise)
}

export async function createExercise(input: {
  name: string
  muscleGroup?: string
}): Promise<Exercise> {
  const { data, error } = await supabase
    .from('exercises')
    .insert(
      exerciseToRow({
        name: input.name,
        muscleGroup: input.muscleGroup,
        createdAt: Date.now(),
      }),
    )
    .select('*')
    .single()

  throwIf(error)
  return toExercise(data as ExerciseRow)
}

/* -------------------------------- Rutinas -------------------------------- */

export async function fetchRoutineDays(): Promise<RoutineDay[]> {
  const { data, error } = await supabase
    .from('routine_days')
    .select('*')
    .order('day_order', { ascending: true })

  throwIf(error)
  return ((data ?? []) as RoutineDayRow[]).map(toRoutineDay)
}

export async function fetchRoutineDay(id: string): Promise<RoutineDay | null> {
  const { data, error } = await supabase
    .from('routine_days')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  throwIf(error)
  return data ? toRoutineDay(data as RoutineDayRow) : null
}

export async function createRoutineDay(input: {
  name: string
  order: number
  exercises: RoutineExercise[]
}): Promise<RoutineDay> {
  const { data, error } = await supabase
    .from('routine_days')
    .insert(routineDayToRow(input))
    .select('*')
    .single()

  throwIf(error)
  return toRoutineDay(data as RoutineDayRow)
}

export async function updateRoutineDay(
  id: string,
  input: { name: string; exercises: RoutineExercise[] },
): Promise<void> {
  const { error } = await supabase
    .from('routine_days')
    .update({ name: input.name, exercises: input.exercises })
    .eq('id', id)

  throwIf(error)
}

export async function deleteRoutineDay(id: string): Promise<void> {
  // Tu FK workout_sessions.routine_day_id no tiene ON DELETE SET NULL:
  // desvinculamos las sesiones antes de borrar el día.
  const { error: detachError } = await supabase
    .from('workout_sessions')
    .update({ routine_day_id: null })
    .eq('routine_day_id', id)

  throwIf(detachError)

  const { error } = await supabase.from('routine_days').delete().eq('id', id)
  throwIf(error)
}

/* -------------------------------- Sesiones ------------------------------- */

export async function fetchWorkoutSessions(): Promise<WorkoutSession[]> {
  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .order('started_at', { ascending: false })

  throwIf(error)
  return ((data ?? []) as WorkoutSessionRow[]).map(toWorkoutSession)
}

/** Sesiones cuya fecha local está entre dos fechas inclusivas (YYYY-MM-DD). */
export async function fetchWorkoutSessionsBetween(
  startDate: string,
  endDate: string,
): Promise<WorkoutSession[]> {
  const start = localDayBounds(startDate).start
  const end = localDayBounds(endDate).end

  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .gte('started_at', start)
    .lt('started_at', end)
    .order('started_at', { ascending: false })

  throwIf(error)
  return ((data ?? []) as WorkoutSessionRow[]).map(toWorkoutSession)
}

export async function fetchWorkoutSessionsForDate(
  date: string,
): Promise<WorkoutSession[]> {
  return fetchWorkoutSessionsBetween(date, date)
}

/**
 * Sesión activa (sin finished_at) del día indicado. La fecha se filtra por el
 * rango local de `started_at`, porque tu tabla no tiene columna `date`.
 */
export async function getActiveSessionForDay(
  routineDayId: string,
  date: string = todayISO(),
): Promise<WorkoutSession | undefined> {
  const { start, end } = localDayBounds(date)

  const { data, error } = await supabase
    .from('workout_sessions')
    .select('*')
    .eq('routine_day_id', routineDayId)
    .is('finished_at', null)
    .gte('started_at', start)
    .lt('started_at', end)
    .order('started_at', { ascending: false })
    .limit(1)

  throwIf(error)
  const row = (data as WorkoutSessionRow[] | null)?.[0]
  return row ? toWorkoutSession(row) : undefined
}

/** Devuelve la sesión activa de hoy o crea una nueva. */
export async function ensureSession(day: RoutineDay): Promise<WorkoutSession> {
  if (day.id == null) throw new Error('El día de rutina no tiene id')

  const existing = await getActiveSessionForDay(day.id)
  if (existing) return existing

  const { data, error } = await supabase
    .from('workout_sessions')
    .insert({
      routine_day_id: day.id,
      routine_name: day.name,
      started_at: toISOString(Date.now()),
    })
    .select('*')
    .single()

  throwIf(error)
  return toWorkoutSession(data as WorkoutSessionRow)
}

export async function finishSession(
  sessionId: string,
  startedAtMs?: number,
): Promise<number> {
  const now = Date.now()
  const durationSeconds =
    startedAtMs != null
      ? Math.max(0, Math.round((now - startedAtMs) / 1000))
      : undefined

  const { error } = await supabase
    .from('workout_sessions')
    .update({
      finished_at: toISOString(now),
      mode: 'guided',
      ...(durationSeconds !== undefined ? { duration_seconds: durationSeconds } : {}),
    })
    .eq('id', sessionId)

  throwIf(error)
  return durationSeconds ?? 0
}

export interface FinishedSessionLogInput {
  exerciseId: string
  setNumber: number
  weightKg: number
  reps: number
  completedAt: number
}

export interface CreateFinishedSessionInput {
  routineDayId: string | null
  routineName: string
  startedAt: number
  finishedAt: number
  durationSeconds: number
  mode: TrainingMode
  changes: ExerciseChange[]
  logs: FinishedSessionLogInput[]
}

/**
 * Guarda una sesión ya terminada (modo libre) con todas sus series y sus
 * cambios de ejercicio. Si falla la inserción de series, borra la sesión
 * recién creada para no dejar un registro huérfano.
 */
export async function createFinishedSession(
  input: CreateFinishedSessionInput,
): Promise<WorkoutSession> {
  const { data, error } = await supabase
    .from('workout_sessions')
    .insert({
      routine_day_id: input.routineDayId,
      routine_name: input.routineName,
      started_at: toISOString(input.startedAt),
      finished_at: toISOString(input.finishedAt),
      duration_seconds: input.durationSeconds,
      mode: input.mode,
      changes: input.changes,
    })
    .select('*')
    .single()

  throwIf(error)
  const session = toWorkoutSession(data as WorkoutSessionRow)

  if (input.logs.length > 0 && session.id) {
    const { error: logsError } = await supabase.from('set_logs').insert(
      input.logs.map((log) => ({
        session_id: session.id,
        exercise_id: log.exerciseId,
        set_number: log.setNumber,
        weight_kg: log.weightKg,
        reps: log.reps,
        completed: true,
        created_at: toISOString(log.completedAt),
      })),
    )

    if (logsError) {
      await supabase.from('workout_sessions').delete().eq('id', session.id)
      throw logsError
    }
  }

  return session
}

/**
 * Cierra sesiones que quedaron abiertas (finished_at null) en días anteriores.
 */
export async function closeStaleSessions(): Promise<void> {
  const { error } = await supabase
    .from('workout_sessions')
    .update({ finished_at: toISOString(Date.now()) })
    .is('finished_at', null)
    .lt('started_at', startOfTodayISO())

  throwIf(error)
}

/* --------------------------------- Series -------------------------------- */

const SET_LOG_SELECT = '*, exercises(name)'

export async function fetchSessionLogs(sessionId: string): Promise<SetLog[]> {
  const { data, error } = await supabase
    .from('set_logs')
    .select(SET_LOG_SELECT)
    .eq('session_id', sessionId)
    .order('set_number', { ascending: true })

  throwIf(error)
  return ((data ?? []) as SetLogRow[]).map(toSetLog)
}

export async function fetchSetLogs(): Promise<SetLog[]> {
  const { data, error } = await supabase
    .from('set_logs')
    .select(SET_LOG_SELECT)
    .order('created_at', { ascending: true })

  throwIf(error)
  return ((data ?? []) as SetLogRow[]).map(toSetLog)
}

export async function fetchSetLogsForSessions(
  sessionIds: string[],
): Promise<SetLog[]> {
  if (sessionIds.length === 0) return []

  const { data, error } = await supabase
    .from('set_logs')
    .select(SET_LOG_SELECT)
    .in('session_id', sessionIds)
    .order('created_at', { ascending: true })

  throwIf(error)
  return ((data ?? []) as SetLogRow[]).map(toSetLog)
}

export async function createSetLog(log: SetLog): Promise<SetLog> {
  if (!log.exerciseId) {
    throw new Error('La serie no tiene un ejercicio asociado')
  }

  const { data, error } = await supabase
    .from('set_logs')
    .insert(setLogToRow(log))
    .select(SET_LOG_SELECT)
    .single()

  throwIf(error)
  return toSetLog(data as SetLogRow)
}

export async function deleteSetLog(id: string): Promise<void> {
  const { error } = await supabase.from('set_logs').delete().eq('id', id)
  throwIf(error)
}

/**
 * Última sesión en la que se registró este ejercicio, excluyendo la sesión
 * actual (para poder mostrar la referencia mientras se entrena).
 */
export async function getLastPerformance(
  exerciseId: string,
  currentSessionId?: string,
): Promise<LastPerformance | null> {
  const base = supabase
    .from('set_logs')
    .select(SET_LOG_SELECT)
    .eq('exercise_id', exerciseId)

  const filtered = currentSessionId
    ? base.neq('session_id', currentSessionId)
    : base

  const { data: latestRows, error } = await filtered
    .order('created_at', { ascending: false })
    .limit(1)

  throwIf(error)
  const latest = (latestRows as SetLogRow[] | null)?.[0]
  if (!latest) return null

  const [
    { data: logRows, error: logsError },
    { data: sessionRow, error: sessionError },
  ] = await Promise.all([
    supabase
      .from('set_logs')
      .select(SET_LOG_SELECT)
      .eq('session_id', latest.session_id)
      .eq('exercise_id', exerciseId)
      .order('set_number', { ascending: true }),
    supabase
      .from('workout_sessions')
      .select('started_at')
      .eq('id', latest.session_id)
      .maybeSingle(),
  ])

  throwIf(logsError)
  throwIf(sessionError)

  const startedAt = toMillis(
    (sessionRow as { started_at?: string | null } | null)?.started_at,
  )

  return {
    sessionDate: startedAt != null ? toISODate(new Date(startedAt)) : null,
    logs: ((logRows ?? []) as SetLogRow[]).map(toSetLog),
  }
}

/** Récord personal (peso máximo, desempata por reps) por ejercicio. */
export async function getPersonalRecords(): Promise<PersonalRecord[]> {
  const [logs, sessions] = await Promise.all([
    fetchSetLogs(),
    fetchWorkoutSessions(),
  ])

  const sessionDates = new Map<string, string>()
  for (const session of sessions) {
    if (session.id != null) sessionDates.set(session.id, session.date)
  }

  const best = new Map<string, PersonalRecord>()

  for (const log of logs) {
    if (log.exerciseId == null) continue
    const previous = best.get(log.exerciseId)
    const isBetter =
      previous == null ||
      log.weightKg > previous.weightKg ||
      (log.weightKg === previous.weightKg && log.reps > previous.reps)

    if (isBetter) {
      best.set(log.exerciseId, {
        exerciseId: log.exerciseId,
        exerciseName: log.exerciseName,
        weightKg: log.weightKg,
        reps: log.reps,
        date: sessionDates.get(log.sessionId) ?? null,
      })
    }
  }

  return [...best.values()].sort((a, b) =>
    a.exerciseName.localeCompare(b.exerciseName, 'es'),
  )
}

/** Agrupa los logs de una sesión por ejercicio conservando el orden de aparición. */
export function groupLogsByExercise(
  logs: SetLog[],
): { name: string; logs: SetLog[] }[] {
  const groups = new Map<string, SetLog[]>()

  for (const log of logs) {
    const group = groups.get(log.exerciseName) ?? []
    group.push(log)
    groups.set(log.exerciseName, group)
  }

  return [...groups.entries()].map(([name, groupLogs]) => ({
    name,
    logs: groupLogs.sort((a, b) => a.setNumber - b.setNumber),
  }))
}
