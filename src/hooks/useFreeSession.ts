import { useCallback, useEffect, useState } from 'react'
import {
  completeScheduledWorkout,
  createFinishedSession,
} from '../db/queries'
import { messageForDataError } from '../lib/errors'
import type { ExerciseChange, TrainingMode, WorkoutSession } from '../types'

export interface FreeSet {
  id: string
  weightKg: number
  reps: number
}

export interface FreeExercise {
  key: string
  exerciseId: string
  exerciseName: string
  /** Ejercicio original de la rutina, para el resumen de cambios. */
  originalExerciseId?: string | null
  originalName?: string | null
  sets: FreeSet[]
}

export interface FreeWorkout {
  version: 1
  userId: string
  routineDayId: string | null
  routineName: string
  startedAt: number
  mode: TrainingMode
  exercises: FreeExercise[]
}

const STORAGE_PREFIX = 'gym-tracker:free-session:'

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`
}

function newKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function isFreeSet(value: unknown): value is FreeSet {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.id === 'string' &&
    typeof item.weightKg === 'number' &&
    Number.isFinite(item.weightKg) &&
    typeof item.reps === 'number' &&
    Number.isFinite(item.reps)
  )
}

function isFreeExercise(value: unknown): value is FreeExercise {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    typeof item.key === 'string' &&
    typeof item.exerciseId === 'string' &&
    typeof item.exerciseName === 'string' &&
    Array.isArray(item.sets) &&
    item.sets.every(isFreeSet)
  )
}

function isFreeWorkout(value: unknown): value is FreeWorkout {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Record<string, unknown>
  return (
    item.version === 1 &&
    typeof item.userId === 'string' &&
    (item.routineDayId === null || typeof item.routineDayId === 'string') &&
    typeof item.routineName === 'string' &&
    typeof item.startedAt === 'number' &&
    Number.isFinite(item.startedAt) &&
    Array.isArray(item.exercises) &&
    item.exercises.every(isFreeExercise)
  )
}

function readSession(userId: string): FreeWorkout | null {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isFreeWorkout(parsed) || parsed.userId !== userId) return null
    return parsed
  } catch {
    return null
  }
}

export function collectChanges(exercises: FreeExercise[]): ExerciseChange[] {
  const seen = new Set<string>()
  const changes: ExerciseChange[] = []

  for (const exercise of exercises) {
    const from = exercise.originalName?.trim()
    if (!from || from === exercise.exerciseName) continue
    const key = `${from}→${exercise.exerciseName}`
    if (seen.has(key)) continue
    seen.add(key)
    changes.push({ from, to: exercise.exerciseName })
  }

  return changes
}

export function useFreeSession(userId: string | null) {
  const [session, setSession] = useState<FreeWorkout | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) {
      setSession(null)
      setLoadedFor(null)
      return
    }
    setSession(readSession(userId))
    setLoadedFor(userId)
  }, [userId])

  useEffect(() => {
    if (!userId || loadedFor !== userId) return
    try {
      if (session) {
        localStorage.setItem(storageKey(userId), JSON.stringify(session))
      } else {
        localStorage.removeItem(storageKey(userId))
      }
    } catch {
      // Sin espacio o modo privado: la sesión sigue viva en memoria.
    }
  }, [session, userId, loadedFor])

  const start = useCallback(
    (input: {
      routineDayId: string | null
      routineName: string
      exercises: { id: string; name: string }[]
    }) => {
      if (!userId) return
      setError(null)
      setSession((current) => {
        if (current) return current
        return {
          version: 1,
          userId,
          routineDayId: input.routineDayId,
          routineName: input.routineName,
          startedAt: Date.now(),
          mode: 'free',
          exercises: input.exercises.map((exercise) => ({
            key: newKey(),
            exerciseId: exercise.id,
            exerciseName: exercise.name,
            originalExerciseId: exercise.id,
            originalName: exercise.name,
            sets: [],
          })),
        }
      })
    },
    [userId],
  )

  const addSet = useCallback(
    (exerciseKey: string, weightKg: number, reps: number) => {
      setSession((current) => {
        if (!current) return current
        return {
          ...current,
          exercises: current.exercises.map((exercise) =>
            exercise.key === exerciseKey
              ? {
                  ...exercise,
                  sets: [
                    ...exercise.sets,
                    { id: newKey(), weightKg, reps },
                  ],
                }
              : exercise,
          ),
        }
      })
    },
    [],
  )

  const removeSet = useCallback((exerciseKey: string, setId: string) => {
    setSession((current) => {
      if (!current) return current
      return {
        ...current,
        exercises: current.exercises.map((exercise) =>
          exercise.key === exerciseKey
            ? {
                ...exercise,
                sets: exercise.sets.filter((set) => set.id !== setId),
              }
            : exercise,
        ),
      }
    })
  }, [])

  const addExercise = useCallback((exercise: { id: string; name: string }) => {
    setSession((current) => {
      if (!current) return current
      return {
        ...current,
        exercises: [
          ...current.exercises,
          {
            key: newKey(),
            exerciseId: exercise.id,
            exerciseName: exercise.name,
            originalExerciseId: null,
            originalName: null,
            sets: [],
          },
        ],
      }
    })
  }, [])

  const replaceExercise = useCallback(
    (exerciseKey: string, exercise: { id: string; name: string }) => {
      setSession((current) => {
        if (!current) return current
        return {
          ...current,
          exercises: current.exercises.map((item) =>
            item.key === exerciseKey
              ? {
                  ...item,
                  exerciseId: exercise.id,
                  exerciseName: exercise.name,
                  originalExerciseId:
                    item.originalExerciseId ?? item.exerciseId,
                  originalName: item.originalName ?? item.exerciseName,
                }
              : item,
          ),
        }
      })
    },
    [],
  )

  const removeExercise = useCallback((exerciseKey: string) => {
    setSession((current) => {
      if (!current) return current
      return {
        ...current,
        exercises: current.exercises.filter(
          (exercise) => exercise.key !== exerciseKey,
        ),
      }
    })
  }, [])

  const discard = useCallback(() => {
    setError(null)
    setSession(null)
  }, [])

  const save = useCallback(
    async (finishedAt: number): Promise<WorkoutSession | null> => {
      if (!session) return null
      const logs = session.exercises.flatMap((exercise) =>
        exercise.sets.map((set, index) => ({
          exerciseId: exercise.exerciseId,
          setNumber: index + 1,
          weightKg: set.weightKg,
          reps: set.reps,
          completedAt: finishedAt,
        })),
      )

      if (logs.length === 0) {
        throw new Error('Añade al menos una serie antes de guardar.')
      }

      setSaving(true)
      setError(null)
      try {
        const durationSeconds = Math.max(
          0,
          Math.round((finishedAt - session.startedAt) / 1000),
        )

        const saved = await createFinishedSession({
          routineDayId: session.routineDayId,
          routineName: session.routineName,
          startedAt: session.startedAt,
          finishedAt,
          durationSeconds,
          mode: 'free',
          changes: collectChanges(session.exercises),
          logs,
        })

        if (saved.id) {
          await completeScheduledWorkout({
            date: saved.date,
            sessionId: saved.id,
            routineDayId: session.routineDayId,
            routineName: session.routineName,
            mode: 'free',
          }).catch(() => undefined)
        }

        setSession(null)
        return saved
      } catch (err) {
        setError(messageForDataError(err))
        throw err
      } finally {
        setSaving(false)
      }
    },
    [session],
  )

  return {
    session,
    saving,
    error,
    start,
    addSet,
    removeSet,
    addExercise,
    replaceExercise,
    removeExercise,
    discard,
    save,
  }
}

export type FreeSessionController = ReturnType<typeof useFreeSession>
