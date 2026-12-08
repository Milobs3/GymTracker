import { toISODate } from '../lib/dates'
import type {
  Exercise,
  RoutineDay,
  RoutineExercise,
  SetLog,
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

export function toMillis(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const millis = new Date(value).getTime()
  return Number.isFinite(millis) ? millis : undefined
}

export function toISOString(millis: number): string {
  return new Date(millis).toISOString()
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
