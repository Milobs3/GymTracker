import { supabase } from '../lib/supabase'
import {
  fetchExercises,
  fetchRoutineDays,
  fetchSetLogs,
  fetchWorkoutSessions,
} from '../db/queries'
import { toISOString } from '../db/mappers'
import { todayISO } from './dates'
import type {
  Exercise,
  RoutineDay,
  RoutineExercise,
  SetLog,
  WorkoutSession,
} from '../types'

export interface BackupFile {
  app: 'gym-tracker'
  version: 2
  exportedAt: string
  data: {
    exercises: Exercise[]
    routineDays: RoutineDay[]
    workoutSessions: WorkoutSession[]
    setLogs: SetLog[]
  }
}

export async function buildBackup(): Promise<BackupFile> {
  const [exercises, routineDays, workoutSessions, setLogs] = await Promise.all([
    fetchExercises(),
    fetchRoutineDays(),
    fetchWorkoutSessions(),
    fetchSetLogs(),
  ])

  return {
    app: 'gym-tracker',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: { exercises, routineDays, workoutSessions, setLogs },
  }
}

export function downloadBackup(backup: BackupFile): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `gym-tracker-backup-${todayISO()}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function normalizeId(value: unknown): string | null {
  if (typeof value === 'string' && value.trim() !== '') return value.trim()
  if (isFiniteNumber(value)) return String(value)
  return null
}

function normalizeMillis(value: unknown): number | null {
  if (isFiniteNumber(value)) return value
  if (typeof value === 'string') {
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

/**
 * Valida un backup y lo normaliza al formato v2 (IDs string, fechas en ms).
 * Acepta backups v1 exportados desde la versión Dexie (IDs numéricos).
 */
export function validateBackup(input: unknown): BackupFile {
  assert(isRecord(input), 'El archivo no es un backup válido.')
  assert(input.app === 'gym-tracker', 'El archivo no pertenece a Gym Tracker.')
  assert(
    input.version === 1 || input.version === 2,
    'Versión de backup no soportada.',
  )
  assert(isRecord(input.data), 'El backup no contiene datos.')

  const data = input.data

  assert(Array.isArray(data.exercises), 'La sección de ejercicios no es válida.')
  assert(Array.isArray(data.routineDays), 'La sección de rutinas no es válida.')
  assert(
    Array.isArray(data.workoutSessions),
    'La sección de sesiones no es válida.',
  )
  assert(Array.isArray(data.setLogs), 'La sección de series no es válida.')

  const exercises: Exercise[] = []
  for (const raw of data.exercises as unknown[]) {
    assert(isRecord(raw), 'Hay un ejercicio inválido en el archivo.')
    const id = normalizeId(raw.id)
    assert(id != null, 'Hay un ejercicio inválido en el archivo.')
    assert(
      typeof raw.name === 'string' && raw.name.trim() !== '',
      'Hay un ejercicio inválido en el archivo.',
    )
    exercises.push({
      id,
      name: raw.name.trim(),
      muscleGroup:
        typeof raw.muscleGroup === 'string' && raw.muscleGroup.trim() !== ''
          ? raw.muscleGroup.trim()
          : undefined,
      createdAt: normalizeMillis(raw.createdAt) ?? Date.now(),
    })
  }

  const routineDays: RoutineDay[] = []
  for (const raw of data.routineDays as unknown[]) {
    assert(
      isRecord(raw) &&
        typeof raw.name === 'string' &&
        raw.name.trim() !== '' &&
        Array.isArray(raw.exercises),
      'Hay un día de rutina inválido en el archivo.',
    )

    const id = normalizeId(raw.id)
    assert(id != null, 'Hay un día de rutina inválido en el archivo.')

    const items: RoutineExercise[] = []
    for (const item of raw.exercises as unknown[]) {
      assert(
        isRecord(item) &&
          isFiniteNumber(item.targetSets) &&
          typeof item.targetReps === 'string' &&
          isFiniteNumber(item.restSeconds),
        'Hay un ejercicio de rutina inválido en el archivo.',
      )

      const exerciseId = normalizeId(item.exerciseId)
      assert(
        exerciseId != null,
        'Hay un ejercicio de rutina inválido en el archivo.',
      )

      items.push({
        exerciseId,
        targetSets: item.targetSets,
        targetReps: item.targetReps,
        restSeconds: item.restSeconds,
      })
    }

    routineDays.push({
      id,
      name: raw.name.trim(),
      order: isFiniteNumber(raw.order) ? raw.order : routineDays.length,
      exercises: items,
      updatedAt: normalizeMillis(raw.updatedAt) ?? Date.now(),
    })
  }

  const workoutSessions: WorkoutSession[] = []
  for (const raw of data.workoutSessions as unknown[]) {
    assert(
      isRecord(raw) &&
        typeof raw.routineDayName === 'string' &&
        typeof raw.date === 'string' &&
        (raw.status === 'active' || raw.status === 'finished'),
      'Hay una sesión inválida en el archivo.',
    )

    const id = normalizeId(raw.id)
    assert(id != null, 'Hay una sesión inválida en el archivo.')

    workoutSessions.push({
      id,
      routineDayId: normalizeId(raw.routineDayId),
      routineDayName: raw.routineDayName,
      date: raw.date,
      startedAt: normalizeMillis(raw.startedAt) ?? Date.now(),
      finishedAt: normalizeMillis(raw.finishedAt) ?? undefined,
      status: raw.status,
    })
  }

  const setLogs: SetLog[] = []
  for (const raw of data.setLogs as unknown[]) {
    assert(
      isRecord(raw) &&
        typeof raw.exerciseName === 'string' &&
        isFiniteNumber(raw.setNumber) &&
        isFiniteNumber(raw.weightKg) &&
        isFiniteNumber(raw.reps),
      'Hay una serie inválida en el archivo.',
    )

    const id = normalizeId(raw.id)
    const sessionId = normalizeId(raw.sessionId)
    assert(
      id != null && sessionId != null,
      'Hay una serie inválida en el archivo.',
    )

    setLogs.push({
      id,
      sessionId,
      exerciseId: normalizeId(raw.exerciseId),
      exerciseName: raw.exerciseName,
      setNumber: raw.setNumber,
      weightKg: raw.weightKg,
      reps: raw.reps,
      completedAt: normalizeMillis(raw.completedAt) ?? Date.now(),
    })
  }

  return {
    app: 'gym-tracker',
    version: 2,
    exportedAt:
      typeof input.exportedAt === 'string'
        ? input.exportedAt
        : new Date().toISOString(),
    data: { exercises, routineDays, workoutSessions, setLogs },
  }
}

function newId(): string {
  return crypto.randomUUID()
}

/**
 * Reemplaza por completo los datos del usuario con los del backup.
 *
 * Se remapean todos los IDs para evitar colisiones con otras filas y se
 * inserta en orden (ejercicios → rutinas → sesiones → series). No es una
 * transacción única porque son peticiones HTTP; si fallara a mitad, el
 * usuario puede volver a importar o reintentar.
 */
export async function importBackup(backup: BackupFile): Promise<void> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError) throw userError
  if (!user) throw new Error('No hay una sesión activa.')

  const exerciseIdMap = new Map<string, string>()
  for (const exercise of backup.data.exercises) {
    if (exercise.id) exerciseIdMap.set(exercise.id, newId())
  }

  const dayIdMap = new Map<string, string>()
  for (const day of backup.data.routineDays) {
    if (day.id) dayIdMap.set(day.id, newId())
  }

  const sessionIdMap = new Map<string, string>()
  for (const session of backup.data.workoutSessions) {
    if (session.id) sessionIdMap.set(session.id, newId())
  }

  // Borrado en orden inverso a las dependencias.
  for (const table of [
    'set_logs',
    'workout_sessions',
    'routine_days',
    'exercises',
  ]) {
    const { error } = await supabase.from(table).delete().eq('user_id', user.id)
    if (error) throw error
  }

  const exerciseRows = backup.data.exercises
    .filter((exercise) => exercise.id != null)
    .map((exercise) => ({
      id: exerciseIdMap.get(exercise.id!)!,
      name: exercise.name,
      // muscle_group es NOT NULL en tu tabla.
      muscle_group: exercise.muscleGroup ?? '',
      created_at: toISOString(exercise.createdAt),
    }))

  if (exerciseRows.length > 0) {
    const { error } = await supabase.from('exercises').insert(exerciseRows)
    if (error) throw error
  }

  const dayRows = backup.data.routineDays
    .filter((day) => day.id != null)
    .map((day) => ({
      id: dayIdMap.get(day.id!)!,
      name: day.name,
      day_order: day.order,
      exercises: day.exercises
        .map((item) => ({
          ...item,
          exerciseId: exerciseIdMap.get(item.exerciseId) ?? '',
        }))
        .filter((item) => item.exerciseId !== ''),
      created_at: toISOString(day.updatedAt),
    }))

  if (dayRows.length > 0) {
    const { error } = await supabase.from('routine_days').insert(dayRows)
    if (error) throw error
  }

  const sessionRows = backup.data.workoutSessions
    .filter((session) => session.id != null)
    .map((session) => ({
      id: sessionIdMap.get(session.id!)!,
      routine_day_id: session.routineDayId
        ? (dayIdMap.get(session.routineDayId) ?? null)
        : null,
      routine_name: session.routineDayName,
      started_at: toISOString(session.startedAt),
      // Tu tabla no tiene status: una sesión está cerrada si finished_at no es null.
      finished_at:
        session.finishedAt != null
          ? toISOString(session.finishedAt)
          : session.status === 'finished'
            ? toISOString(session.startedAt)
            : null,
    }))

  if (sessionRows.length > 0) {
    const { error } = await supabase.from('workout_sessions').insert(sessionRows)
    if (error) throw error
  }

  const logRows = backup.data.setLogs
    .filter(
      (log) =>
        sessionIdMap.has(log.sessionId) &&
        log.exerciseId != null &&
        exerciseIdMap.has(log.exerciseId),
    )
    .map((log) => ({
      session_id: sessionIdMap.get(log.sessionId)!,
      exercise_id: exerciseIdMap.get(log.exerciseId!)!,
      set_number: log.setNumber,
      weight_kg: log.weightKg,
      reps: log.reps,
      completed: true,
      created_at: toISOString(log.completedAt),
    }))

  if (logRows.length > 0) {
    const { error } = await supabase.from('set_logs').insert(logRows)
    if (error) throw error
  }
}
