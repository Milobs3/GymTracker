import { supabase } from '../lib/supabase'
import { toISODate, todayISO } from '../lib/dates'
import type {
  Exercise,
  LastPerformance,
  PersonalRecord,
  RoutineDay,
  RoutineExercise,
  SetLog,
  WorkoutSession,
} from '../types'
import {
  exerciseToRow,
  routineDayToRow,
  setLogToRow,
  toExercise,
  toISOString,
  toMillis,
  toRoutineDay,
  toSetLog,
  toWorkoutSession,
  type ExerciseRow,
  type RoutineDayRow,
  type SetLogRow,
  type WorkoutSessionRow,
} from './mappers'

function throwIf(error: unknown): void {
  if (error) throw error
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

export async function finishSession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('workout_sessions')
    .update({ finished_at: toISOString(Date.now()) })
    .eq('id', sessionId)

  throwIf(error)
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
