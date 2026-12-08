import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import { Sheet } from '../components/Sheet'
import {
  ChevronDownIcon,
  MinusIcon,
  PlusIcon,
  TrashIcon,
} from '../components/icons'
import { useToast } from '../context/ToastContext'
import {
  createExercise as createExerciseRequest,
  createRoutineDay,
  fetchExercises,
  fetchRoutineDay,
  fetchRoutineDays,
  updateRoutineDay,
} from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import type { Exercise, RoutineExercise } from '../types'

const REST_PRESETS = [60, 90, 120, 150]
const inputClass =
  'h-11 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/80 px-3 text-sm font-medium text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20'

interface StepperProps {
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}

function Stepper({
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: StepperProps) {
  return (
    <div className="flex items-center gap-1 rounded-xl border border-zinc-700/70 bg-zinc-800/60 p-1">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-700 disabled:opacity-40"
        aria-label="Restar"
      >
        <MinusIcon className="h-4 w-4" />
      </button>
      <span className="min-w-10 flex-1 text-center text-sm font-semibold tabular-nums">
        {value}
        {suffix}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-700 disabled:opacity-40"
        aria-label="Sumar"
      >
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  )
}

export function RoutineEditorPage() {
  const params = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { toast } = useToast()

  const dayId = params.id ?? null
  const isNew = dayId == null

  const dayQuery = useSupabaseQuery(
    () => (dayId == null ? Promise.resolve(null) : fetchRoutineDay(dayId)),
    [dayId],
  )
  const exercisesQuery = useSupabaseQuery(fetchExercises, [])

  const exercises = exercisesQuery.data

  const [name, setName] = useState('')
  const [items, setItems] = useState<RoutineExercise[]>([])
  const [saving, setSaving] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [newGroup, setNewGroup] = useState('')
  const initialized = useRef(false)

  useEffect(() => {
    initialized.current = false
    setName('')
    setItems([])
  }, [dayId])

  useEffect(() => {
    const loadedDay = dayQuery.data
    if (isNew || initialized.current || !loadedDay || loadedDay.id !== dayId) {
      return
    }
    initialized.current = true
    setName(loadedDay.name)
    setItems(loadedDay.exercises.map((item) => ({ ...item })))
  }, [isNew, dayId, dayQuery.data])

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>()
    for (const exercise of exercises ?? []) {
      if (exercise.id != null) map.set(exercise.id, exercise)
    }
    return map
  }, [exercises])

  const filteredExercises = useMemo(() => {
    const term = search.trim().toLowerCase()
    const list = exercises ?? []
    if (!term) return list
    return list.filter((exercise) =>
      exercise.name.toLowerCase().includes(term),
    )
  }, [exercises, search])

  const updateItem = (index: number, patch: Partial<RoutineExercise>) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    )
  }

  const removeItem = (index: number) => {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))
  }

  const moveItem = (index: number, direction: -1 | 1) => {
    setItems((current) => {
      const next = [...current]
      const target = index + direction
      if (target < 0 || target >= next.length) return current
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const addExercise = (exercise: Exercise) => {
    if (exercise.id == null) return
    if (items.some((item) => item.exerciseId === exercise.id)) {
      toast('Ese ejercicio ya está en el día')
      return
    }
    setItems((current) => [
      ...current,
      {
        exerciseId: exercise.id!,
        targetSets: 3,
        targetReps: '8-12',
        restSeconds: 90,
      },
    ])
    setPickerOpen(false)
    setSearch('')
  }

  const createExercise = async () => {
    const cleanName = newName.trim()
    if (!cleanName) {
      toast('Escribe un nombre para el ejercicio', 'error')
      return
    }

    const existing = (exercises ?? []).find(
      (exercise) => exercise.name.toLowerCase() === cleanName.toLowerCase(),
    )
    if (existing) {
      addExercise(existing)
      setNewName('')
      setNewGroup('')
      return
    }

    try {
      const created = await createExerciseRequest({
        name: cleanName,
        muscleGroup: newGroup.trim() || undefined,
      })
      setNewName('')
      setNewGroup('')
      exercisesQuery.refresh()
      addExercise(created)
    } catch {
      toast('No se pudo crear el ejercicio. Revisa tu conexión.', 'error')
    }
  }

  const handleSave = async () => {
    const cleanName = name.trim()
    if (!cleanName) {
      toast('Ponle nombre al día de entrenamiento', 'error')
      return
    }
    if (items.length === 0) {
      toast('Añade al menos un ejercicio', 'error')
      return
    }

    setSaving(true)
    try {
      if (isNew) {
        const days = await fetchRoutineDays()
        const maxOrder = days.reduce(
          (max, day) => Math.max(max, day.order),
          -1,
        )
        await createRoutineDay({
          name: cleanName,
          order: maxOrder + 1,
          exercises: items,
        })
        toast('Rutina creada', 'success')
      } else if (dayId) {
        await updateRoutineDay(dayId, { name: cleanName, exercises: items })
        toast('Rutina guardada', 'success')
      }
      navigate('/rutinas')
    } catch {
      toast('No se pudo guardar la rutina. Revisa tu conexión.', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (dayQuery.error) {
    return (
      <>
        <ScreenHeader title="Rutina" onBack={() => navigate('/rutinas')} />
        <ErrorState message={dayQuery.error} onRetry={dayQuery.refresh} />
      </>
    )
  }

  if (!isNew && dayQuery.loading && dayQuery.data === undefined) {
    return (
      <>
        <ScreenHeader title="Rutina" onBack={() => navigate('/rutinas')} />
        <InlineLoading message="Cargando rutina…" />
      </>
    )
  }

  if (!isNew && dayQuery.data === null) {
    return (
      <>
        <ScreenHeader
          title="Rutina no encontrada"
          onBack={() => navigate('/rutinas')}
        />
        <EmptyState
          title="No existe"
          description="Esta rutina puede haber sido eliminada."
          action={
            <Button onClick={() => navigate('/rutinas')}>
              Volver a Rutinas
            </Button>
          }
        />
      </>
    )
  }

  return (
    <>
      <ScreenHeader
        title={isNew ? 'Nuevo día' : 'Editar día'}
        subtitle={isNew ? 'Define tu entrenamiento' : (dayQuery.data?.name ?? '')}
        onBack={() => navigate('/rutinas')}
      />

      <div className="space-y-4">
        <div>
          <label
            htmlFor="routine-name"
            className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase"
          >
            Nombre del día
          </label>
          <input
            id="routine-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Push A, Pierna, Full body…"
            className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-3.5 text-base font-semibold text-zinc-100 outline-none placeholder:font-normal placeholder:text-zinc-600 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20"
          />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
              Ejercicios
            </p>
            <span className="text-xs text-zinc-500">{items.length}</span>
          </div>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 px-4 py-8 text-center text-sm text-zinc-500">
              Añade ejercicios con el botón de abajo.
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item, index) => {
                const exercise = exerciseMap.get(item.exerciseId)
                return (
                  <div
                    key={`${item.exerciseId}-${index}`}
                    className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3"
                  >
                    <div className="flex items-center gap-1.5">
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {exercise?.name ?? 'Ejercicio eliminado'}
                      </p>
                      <button
                        type="button"
                        onClick={() => moveItem(index, -1)}
                        disabled={index === 0}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        aria-label="Subir"
                      >
                        <ChevronDownIcon className="h-4 w-4 rotate-180" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveItem(index, 1)}
                        disabled={index === items.length - 1}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 disabled:opacity-30"
                        aria-label="Bajar"
                      >
                        <ChevronDownIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-red-400/80 hover:bg-red-500/10 hover:text-red-400"
                        aria-label="Quitar ejercicio"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div>
                        <p className="mb-1 text-[10px] font-medium tracking-wide text-zinc-500 uppercase">
                          Series
                        </p>
                        <Stepper
                          value={item.targetSets}
                          min={1}
                          max={10}
                          onChange={(value) =>
                            updateItem(index, { targetSets: value })
                          }
                        />
                      </div>
                      <div>
                        <p className="mb-1 text-[10px] font-medium tracking-wide text-zinc-500 uppercase">
                          Reps objetivo
                        </p>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={item.targetReps}
                          onChange={(event) =>
                            updateItem(index, { targetReps: event.target.value })
                          }
                          placeholder="8-12"
                          aria-label="Repeticiones objetivo"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="mt-2">
                      <p className="mb-1 text-[10px] font-medium tracking-wide text-zinc-500 uppercase">
                        Descanso
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="w-24">
                          <Stepper
                            value={item.restSeconds}
                            min={15}
                            max={600}
                            step={15}
                            suffix="s"
                            onChange={(value) =>
                              updateItem(index, { restSeconds: value })
                            }
                          />
                        </div>
                        {REST_PRESETS.map((seconds) => (
                          <button
                            key={seconds}
                            type="button"
                            onClick={() =>
                              updateItem(index, { restSeconds: seconds })
                            }
                            className={`h-8 rounded-lg border px-2 text-[11px] font-semibold tabular-nums ${
                              item.restSeconds === seconds
                                ? 'border-lime-400/50 bg-lime-400/15 text-lime-400'
                                : 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
                            }`}
                          >
                            {seconds}s
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-700 text-sm font-semibold text-zinc-400 hover:border-lime-400/50 hover:text-lime-400"
          >
            <PlusIcon className="h-4 w-4" />
            Añadir ejercicio
          </button>
        </div>

        <Button
          variant="primary"
          className="w-full"
          onClick={() => {
            void handleSave()
          }}
          disabled={saving}
        >
          {saving ? 'Guardando…' : 'Guardar rutina'}
        </Button>
      </div>

      <Sheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Añadir ejercicio"
      >
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar ejercicio…"
          className={`${inputClass} h-12`}
          aria-label="Buscar ejercicio"
        />

        <div className="mt-3 max-h-[38dvh] space-y-1 overflow-y-auto">
          {exercisesQuery.error ? (
            <ErrorState
              message={exercisesQuery.error}
              onRetry={exercisesQuery.refresh}
            />
          ) : exercises === undefined ? (
            <p className="py-6 text-center text-sm text-zinc-500">
              Cargando ejercicios…
            </p>
          ) : filteredExercises.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">
              No hay ejercicios que coincidan.
            </p>
          ) : (
            filteredExercises.map((exercise) => {
              const added = items.some(
                (item) => item.exerciseId === exercise.id,
              )
              return (
                <button
                  key={exercise.id}
                  type="button"
                  onClick={() => addExercise(exercise)}
                  disabled={added}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left hover:bg-zinc-800 disabled:opacity-40"
                >
                  <span className="min-w-0 truncate text-sm font-medium">
                    {exercise.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-zinc-500">
                    {added ? 'Añadido' : (exercise.muscleGroup ?? '')}
                  </span>
                </button>
              )
            })
          )}
        </div>

        <div className="mt-4 border-t border-zinc-800 pt-4">
          <p className="mb-2 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
            Crear nuevo
          </p>
          <div className="space-y-2">
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Nombre del ejercicio"
              className={inputClass}
              aria-label="Nombre del ejercicio nuevo"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newGroup}
                onChange={(event) => setNewGroup(event.target.value)}
                placeholder="Grupo muscular (opcional)"
                className={`${inputClass} min-w-0 flex-1`}
                aria-label="Grupo muscular"
              />
              <Button
                variant="secondary"
                className="shrink-0"
                onClick={() => {
                  void createExercise()
                }}
              >
                <PlusIcon className="h-4 w-4" />
                Crear
              </Button>
            </div>
          </div>
        </div>
      </Sheet>
    </>
  )
}
