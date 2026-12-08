import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import { CopyIcon, PlusIcon, TrashIcon } from '../components/icons'
import { useToast } from '../context/ToastContext'
import {
  createRoutineDay,
  deleteRoutineDay,
  fetchExercises,
  fetchRoutineDays,
} from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import type { Exercise, RoutineDay } from '../types'

const editLinkClass =
  'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-800 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-700'

export function RoutinesPage() {
  const navigate = useNavigate()
  const { toast } = useToast()

  const daysQuery = useSupabaseQuery(fetchRoutineDays, [])
  const exercisesQuery = useSupabaseQuery(fetchExercises, [])

  const days = daysQuery.data
  const exercises = exercisesQuery.data

  const [deleteTarget, setDeleteTarget] = useState<RoutineDay | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [duplicating, setDuplicating] = useState<string | null>(null)

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>()
    for (const exercise of exercises ?? []) {
      if (exercise.id != null) map.set(exercise.id, exercise)
    }
    return map
  }, [exercises])

  const handleDuplicate = async (day: RoutineDay) => {
    if (!day.id) return
    setDuplicating(day.id)
    try {
      const maxOrder = (days ?? []).reduce(
        (max, item) => Math.max(max, item.order),
        -1,
      )
      await createRoutineDay({
        name: `${day.name} (copia)`,
        order: maxOrder + 1,
        exercises: day.exercises.map((item) => ({ ...item })),
      })
      daysQuery.refresh()
      toast('Rutina duplicada', 'success')
    } catch {
      toast('No se pudo duplicar la rutina. Revisa tu conexión.', 'error')
    } finally {
      setDuplicating(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget?.id) return
    setDeleting(true)
    try {
      await deleteRoutineDay(deleteTarget.id)
      setDeleteTarget(null)
      daysQuery.refresh()
      toast('Rutina eliminada', 'success')
    } catch {
      toast('No se pudo eliminar la rutina. Revisa tu conexión.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <ScreenHeader
        title="Rutinas"
        subtitle="Tus días de entrenamiento"
        action={
          <Button
            size="sm"
            variant="primary"
            onClick={() => navigate('/rutinas/nueva')}
          >
            <PlusIcon className="h-4 w-4" />
            Nueva
          </Button>
        }
      />

      {daysQuery.error ? (
        <ErrorState message={daysQuery.error} onRetry={daysQuery.refresh} />
      ) : days === undefined ? (
        <InlineLoading message="Cargando rutinas…" />
      ) : days.length === 0 ? (
        <EmptyState
          title="Crea tu primera rutina"
          description="Define días, ejercicios, series objetivo y descansos a tu medida."
          action={
            <Button
              variant="primary"
              onClick={() => navigate('/rutinas/nueva')}
            >
              <PlusIcon className="h-4 w-4" />
              Nueva rutina
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {days.map((day) => {
            const totalSets = day.exercises.reduce(
              (total, item) => total + item.targetSets,
              0,
            )
            const preview = day.exercises
              .map((item) => exerciseMap.get(item.exerciseId)?.name)
              .filter(Boolean)
              .join(' · ')

            return (
              <div
                key={day.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
              >
                <p className="font-semibold">{day.name}</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {day.exercises.length} ejercicios · {totalSets} series
                </p>
                {preview && (
                  <p className="mt-2 line-clamp-2 text-xs text-zinc-400">
                    {preview}
                  </p>
                )}
                <div className="mt-3 flex gap-2">
                  <Link to={`/rutinas/${day.id}`} className={editLinkClass}>
                    Editar
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      void handleDuplicate(day)
                    }}
                    disabled={duplicating === day.id}
                    aria-label={`Duplicar ${day.name}`}
                  >
                    <CopyIcon className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget(day)}
                    aria-label={`Eliminar ${day.name}`}
                  >
                    <TrashIcon className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {exercisesQuery.error && days && (
        <p className="mt-4 text-center text-xs text-red-300">
          No se pudieron cargar los ejercicios: {exercisesQuery.error}
        </p>
      )}

      <ConfirmDialog
        open={deleteTarget != null}
        title="¿Eliminar rutina?"
        message={`Se eliminará "${deleteTarget?.name ?? ''}". El historial de entrenamientos se conserva.`}
        confirmLabel="Eliminar"
        danger
        busy={deleting}
        onConfirm={() => {
          void handleDelete()
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}
