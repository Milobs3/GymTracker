import { useCallback, useEffect, useState } from 'react'
import {
  createSetLog,
  deleteSetLog,
  ensureSession,
  fetchSessionLogs,
  finishSession,
  getActiveSessionForDay,
} from '../db/queries'
import { messageForDataError } from '../lib/errors'
import type { Exercise, RoutineDay, SetLog, WorkoutSession } from '../types'

/**
 * Gestiona la sesión activa de un día de rutina y sus series.
 * No conoce la UI ni el temporizador: solo datos y mutaciones.
 */
export function useTrainSession(day: RoutineDay | null) {
  const [session, setSession] = useState<WorkoutSession | null>(null)
  const [logs, setLogs] = useState<SetLog[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  const dayId = day?.id ?? null

  useEffect(() => {
    if (!dayId) {
      setSession(null)
      setLogs([])
      setError(null)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError(null)

    getActiveSessionForDay(dayId)
      .then(async (found) => {
        if (!active) return
        if (!found) {
          setSession(null)
          setLogs([])
          return
        }
        const rows = await fetchSessionLogs(found.id!)
        if (!active) return
        setSession(found)
        setLogs(rows)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(messageForDataError(err))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [dayId, version])

  const completeSet = useCallback(
    async (
      exercise: Exercise,
      setNumber: number,
      weightKg: number,
      reps: number,
    ): Promise<SetLog> => {
      if (!day) throw new Error('No hay día seleccionado')

      // La sesión se crea en la primera serie completada.
      const activeSession = session ?? (await ensureSession(day))

      const saved = await createSetLog({
        sessionId: activeSession.id!,
        exerciseId: exercise.id ?? null,
        exerciseName: exercise.name,
        setNumber,
        weightKg,
        reps,
        completedAt: Date.now(),
      })

      setSession(activeSession)
      setLogs((current) => [
        ...current.filter(
          (log) =>
            !(
              log.exerciseId === saved.exerciseId &&
              log.setNumber === saved.setNumber
            ),
        ),
        saved,
      ])

      return saved
    },
    [day, session],
  )

  const undoSet = useCallback(async (log: SetLog) => {
    if (!log.id) return
    await deleteSetLog(log.id)
    setLogs((current) => current.filter((item) => item.id !== log.id))
  }, [])

  const finish = useCallback(async () => {
    if (!session?.id) return
    await finishSession(session.id)
    setSession(null)
    setLogs([])
    setVersion((current) => current + 1)
  }, [session])

  const reload = useCallback(() => {
    setVersion((current) => current + 1)
  }, [])

  return { session, logs, loading, error, completeSet, undoSet, finish, reload }
}
