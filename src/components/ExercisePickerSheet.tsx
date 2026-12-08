import { useMemo, useState } from 'react'
import { useToast } from '../context/ToastContext'
import type { Exercise } from '../types'
import { Button } from './Button'
import { Sheet } from './Sheet'
import { PlusIcon } from './icons'

const inputClass =
  'h-11 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/80 px-3 text-sm font-medium text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20'

interface ExercisePickerSheetProps {
  open: boolean
  title: string
  exercises: Exercise[]
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  onClose: () => void
  onSelect: (exercise: Exercise) => void
  onCreate: (name: string, muscleGroup?: string) => Promise<Exercise>
}

export function ExercisePickerSheet({
  open,
  title,
  exercises,
  loading = false,
  error = null,
  onRetry,
  onClose,
  onSelect,
  onCreate,
}: ExercisePickerSheetProps) {
  const { toast } = useToast()
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [newGroup, setNewGroup] = useState('')
  const [creating, setCreating] = useState(false)

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return exercises
    return exercises.filter((exercise) =>
      exercise.name.toLowerCase().includes(term),
    )
  }, [exercises, search])

  const handleCreate = async () => {
    const cleanName = newName.trim()
    if (!cleanName) {
      toast('Escribe un nombre para el ejercicio', 'error')
      return
    }

    const existing = exercises.find(
      (exercise) => exercise.name.toLowerCase() === cleanName.toLowerCase(),
    )
    if (existing) {
      onSelect(existing)
      setNewName('')
      setNewGroup('')
      return
    }

    setCreating(true)
    try {
      const created = await onCreate(cleanName, newGroup.trim() || undefined)
      setNewName('')
      setNewGroup('')
      onSelect(created)
    } catch {
      toast('No se pudo crear el ejercicio. Revisa tu conexión.', 'error')
    } finally {
      setCreating(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Buscar ejercicio…"
        className={`${inputClass} h-12`}
        aria-label="Buscar ejercicio"
      />

      <div className="mt-3 max-h-[38dvh] space-y-1 overflow-y-auto">
        {error ? (
          <div className="py-6 text-center">
            <p className="text-sm text-red-300">{error}</p>
            {onRetry && (
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={onRetry}
              >
                Reintentar
              </Button>
            )}
          </div>
        ) : loading ? (
          <p className="py-6 text-center text-sm text-zinc-500">
            Cargando ejercicios…
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-zinc-500">
            No hay ejercicios que coincidan.
          </p>
        ) : (
          filtered.map((exercise) => (
            <button
              key={exercise.id}
              type="button"
              onClick={() => onSelect(exercise)}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left hover:bg-zinc-800"
            >
              <span className="min-w-0 truncate text-sm font-medium">
                {exercise.name}
              </span>
              <span className="shrink-0 text-[11px] text-zinc-500">
                {exercise.muscleGroup ?? ''}
              </span>
            </button>
          ))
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
                void handleCreate()
              }}
              disabled={creating}
            >
              <PlusIcon className="h-4 w-4" />
              {creating ? 'Creando…' : 'Crear'}
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  )
}
