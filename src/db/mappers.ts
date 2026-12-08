import { toISODate } from '../lib/dates'
import type {
  Exercise,
  ExerciseChange,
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

/* Filas tal y como las devuelve Postgres (snake_case). */

export interface ExerciseRow {
  id: string
  name: string
  muscle_group: string | null
  notes: string | null
  created_at: string | null
}

export interface RoutineDayRow {
  id: string
  name: string
  day_order: number
  exercises: RoutineExercise[] | null
  created_at: string | null
}

export interface WorkoutSessionRow {
  id: string
  routine_day_id: string | null
  routine_name: string
  started_at: string | null
  finished_at: string | null
  duration_seconds: number | null
  mode: string | null
  changes: ExerciseChange[] | null
}

export interface SetLogRow {
  id: string
  session_id: string
  exercise_id: string
  set_number: number
  weight_kg: number | string
  reps: number
  rir: number | null
  completed: boolean | null
  created_at: string | null
  /** Relación embebida por PostgREST: exercises(name). */
  exercises?: { name: string } | null
}

export interface UserProfileRow {
  user_id: string
  weight_kg: number | string | null
  height_cm: number | string | null
  age: number | null
  goal: string | null
  weekly_plan: unknown
  created_at: string | null
  updated_at: string | null
}

export interface ScheduledWorkoutRow {
  id: string
  routine_day_id: string | null
  routine_name: string
  scheduled_date: string
  status: string
  mode: string
  session_id: string | null
  created_at: string | null
  updated_at: string | null
}

export function toMillis(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const millis = new Date(value).getTime()
  return Number.isFinite(millis) ? millis : undefined
}

export function toISOString(millis: number): string {
  return new Date(millis).toISOString()
}

function normalizeNumber(value: number | string | null): number | undefined {
  if (value == null) return undefined
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function isTrainingMode(value: unknown): value is TrainingMode {
  return value === 'guided' || value === 'free'
}

function isScheduleStatus(value: unknown): value is ScheduleStatus {
  return (
    value === 'scheduled' || value === 'completed' || value === 'cancelled'
  )
}

export function normalizeWeeklyPlan(value: unknown): WeeklyPlan {
  if (typeof value !== 'object' || value === null) return {}
  const plan: WeeklyPlan = {}
  for (const [key, id] of Object.entries(value)) {
    if (typeof id === 'string' && id !== '') plan[key] = id
  }
  return plan
}

export function toExercise(row: ExerciseRow): Exercise {
  return {
    id: row.id,
    name: row.name,
    muscleGroup: row.muscle_group?.trim() ? row.muscle_group.trim() : undefined,
    createdAt: toMillis(row.created_at) ?? Date.now(),
  }
}

export function exerciseToRow(exercise: Exercise) {
  return {
    name: exercise.name,
    // En tu tabla muscle_group es NOT NULL: usamos cadena vacía si no hay grupo.
    muscle_group: exercise.muscleGroup?.trim() ?? '',
    created_at: toISOString(exercise.createdAt),
  }
}

export function toRoutineDay(row: RoutineDayRow): RoutineDay {
  return {
    id: row.id,
    name: row.name,
    order: row.day_order,
    exercises: Array.isArray(row.exercises) ? row.exercises : [],
    updatedAt: toMillis(row.created_at) ?? Date.now(),
  }
}

export function routineDayToRow(day: {
  name: string
  order: number
  exercises: RoutineExercise[]
}) {
  return {
    name: day.name,
    day_order: day.order,
    exercises: day.exercises,
  }
}

export function toWorkoutSession(row: WorkoutSessionRow): WorkoutSession {
  const startedAt = toMillis(row.started_at) ?? Date.now()
  const finishedAt = toMillis(row.finished_at)

  return {
    id: row.id,
    routineDayId: row.routine_day_id,
    routineDayName: row.routine_name,
    date: toISODate(new Date(startedAt)),
    startedAt,
    finishedAt,
    status: finishedAt != null ? 'finished' : 'active',
    durationSeconds: row.duration_seconds ?? undefined,
    mode: isTrainingMode(row.mode) ? row.mode : 'guided',
    changes: Array.isArray(row.changes) ? row.changes : [],
  }
}

export function toSetLog(row: SetLogRow): SetLog {
  return {
    id: row.id,
    sessionId: row.session_id,
    exerciseId: row.exercise_id,
    exerciseName: row.exercises?.name ?? 'Ejercicio',
    setNumber: row.set_number,
    weightKg: Number(row.weight_kg),
    reps: row.reps,
    completedAt: toMillis(row.created_at) ?? Date.now(),
  }
}

export function setLogToRow(log: SetLog) {
  return {
    session_id: log.sessionId,
    exercise_id: log.exerciseId,
    set_number: log.setNumber,
    weight_kg: log.weightKg,
    reps: log.reps,
    completed: true,
    created_at: toISOString(log.completedAt),
  }
}

export function toUserProfile(row: UserProfileRow): UserProfile {
  return {
    weightKg: normalizeNumber(row.weight_kg),
    heightCm: normalizeNumber(row.height_cm),
    age: row.age ?? undefined,
    goal: row.goal?.trim() ? row.goal.trim() : undefined,
    weeklyPlan: normalizeWeeklyPlan(row.weekly_plan),
    updatedAt: toMillis(row.updated_at) ?? Date.now(),
  }
}

export function toScheduledWorkout(
  row: ScheduledWorkoutRow,
): ScheduledWorkout {
  return {
    id: row.id,
    routineDayId: row.routine_day_id,
    routineName: row.routine_name,
    date: row.scheduled_date,
    status: isScheduleStatus(row.status) ? row.status : 'scheduled',
    mode: isTrainingMode(row.mode) ? row.mode : 'guided',
    sessionId: row.session_id,
    updatedAt: toMillis(row.updated_at) ?? Date.now(),
  }
}

export function scheduledWorkoutToRow(workout: ScheduledWorkout) {
  return {
    routine_day_id: workout.routineDayId,
    routine_name: workout.routineName,
    scheduled_date: workout.date,
    status: workout.status,
    mode: workout.mode,
    session_id: workout.sessionId ?? null,
    updated_at: toISOString(workout.updatedAt),
  }
}
