import { supabase } from '../lib/supabase'
import type { RoutineExercise } from '../types'

interface SeedExercise {
  name: string
  muscleGroup: string
}

interface SeedRoutineExercise {
  name: string
  sets: number
  reps: string
  rest: number
}

interface SeedRoutineDay {
  name: string
  exercises: SeedRoutineExercise[]
}

const EXERCISES: SeedExercise[] = [
  { name: 'Press banca', muscleGroup: 'Pecho' },
  { name: 'Press inclinado con mancuernas', muscleGroup: 'Pecho' },
  { name: 'Press militar con mancuernas', muscleGroup: 'Hombro' },
  { name: 'Elevaciones laterales', muscleGroup: 'Hombro' },
  { name: 'Extensión de tríceps en polea', muscleGroup: 'Tríceps' },
  { name: 'Remo con barra', muscleGroup: 'Espalda' },
  { name: 'Jalón al pecho', muscleGroup: 'Espalda' },
  { name: 'Remo sentado en polea', muscleGroup: 'Espalda' },
  { name: 'Face pull', muscleGroup: 'Hombro' },
  { name: 'Curl con barra', muscleGroup: 'Bíceps' },
  { name: 'Press militar con barra', muscleGroup: 'Hombro' },
  { name: 'Press banca inclinado', muscleGroup: 'Pecho' },
  { name: 'Aperturas en polea', muscleGroup: 'Pecho' },
  { name: 'Fondos en paralelas', muscleGroup: 'Pecho' },
  { name: 'Dominadas', muscleGroup: 'Espalda' },
  { name: 'Remo en T', muscleGroup: 'Espalda' },
  { name: 'Pullover en polea', muscleGroup: 'Espalda' },
  { name: 'Pájaros con mancuernas', muscleGroup: 'Hombro' },
  { name: 'Curl martillo', muscleGroup: 'Bíceps' },
]

const ROUTINE: SeedRoutineDay[] = [
  {
    name: 'Push A',
    exercises: [
      { name: 'Press banca', sets: 4, reps: '6-8', rest: 150 },
      { name: 'Press inclinado con mancuernas', sets: 3, reps: '8-10', rest: 120 },
      { name: 'Press militar con mancuernas', sets: 3, reps: '8-10', rest: 120 },
      { name: 'Elevaciones laterales', sets: 4, reps: '12-15', rest: 60 },
      { name: 'Extensión de tríceps en polea', sets: 3, reps: '10-12', rest: 60 },
    ],
  },
  {
    name: 'Pull A',
    exercises: [
      { name: 'Remo con barra', sets: 4, reps: '6-8', rest: 150 },
      { name: 'Jalón al pecho', sets: 3, reps: '8-10', rest: 120 },
      { name: 'Remo sentado en polea', sets: 3, reps: '10-12', rest: 90 },
      { name: 'Face pull', sets: 3, reps: '12-15', rest: 60 },
      { name: 'Curl con barra', sets: 3, reps: '10-12', rest: 60 },
    ],
  },
  {
    name: 'Push B',
    exercises: [
      { name: 'Press militar con barra', sets: 4, reps: '6-8', rest: 150 },
      { name: 'Press banca inclinado', sets: 3, reps: '8-10', rest: 120 },
      { name: 'Aperturas en polea', sets: 3, reps: '12-15', rest: 60 },
      { name: 'Elevaciones laterales', sets: 4, reps: '12-15', rest: 60 },
      { name: 'Fondos en paralelas', sets: 3, reps: '8-10', rest: 90 },
    ],
  },
  {
    name: 'Pull B',
    exercises: [
      { name: 'Dominadas', sets: 4, reps: '6-10', rest: 150 },
      { name: 'Remo en T', sets: 3, reps: '8-10', rest: 120 },
      { name: 'Pullover en polea', sets: 3, reps: '12-15', rest: 60 },
      { name: 'Pájaros con mancuernas', sets: 3, reps: '12-15', rest: 60 },
      { name: 'Curl martillo', sets: 3, reps: '10-12', rest: 60 },
    ],
  },
]

/**
 * Guarda en memoria la promesa de seed por usuario. Evita que el doble
 * montaje de StrictMode (o dos pestañas) inserte el seed dos veces.
 */
const seedPromises = new Map<string, Promise<void>>()

export function ensureUserSeeded(userId: string): Promise<void> {
  const cached = seedPromises.get(userId)
  if (cached) return cached

  const promise = seedUserData().catch((error: unknown) => {
    seedPromises.delete(userId)
    throw error
  })
  seedPromises.set(userId, promise)
  return promise
}

async function seedUserData(): Promise<void> {
  const [exercisesCount, daysCount] = await Promise.all([
    supabase.from('exercises').select('id', { count: 'exact', head: true }),
    supabase.from('routine_days').select('id', { count: 'exact', head: true }),
  ])

  if (exercisesCount.error) throw exercisesCount.error
  if (daysCount.error) throw daysCount.error

  // Si el usuario ya tiene ejercicios o rutinas, no tocamos nada.
  if ((exercisesCount.count ?? 0) > 0 || (daysCount.count ?? 0) > 0) return

  const names = EXERCISES.map((exercise) => exercise.name)

  const { error: insertError } = await supabase.from('exercises').insert(
    EXERCISES.map((exercise) => ({
      name: exercise.name,
      muscle_group: exercise.muscleGroup,
    })),
  )

  if (insertError) throw insertError

  const { data: created, error: listError } = await supabase
    .from('exercises')
    .select('id, name')
    .in('name', names)

  if (listError) throw listError

  const idByName = new Map<string, string>()
  for (const row of (created ?? []) as { id: string; name: string }[]) {
    idByName.set(row.name, row.id)
  }

  const missing = names.filter((name) => !idByName.has(name))
  if (missing.length > 0) {
    throw new Error(`No se pudieron crear todos los ejercicios: ${missing.join(', ')}`)
  }

  const rows = ROUTINE.map((day, index) => ({
    name: day.name,
    day_order: index,
    exercises: day.exercises.map<RoutineExercise>((item) => ({
      exerciseId: idByName.get(item.name)!,
      targetSets: item.sets,
      targetReps: item.reps,
      restSeconds: item.rest,
    })),
  }))

  const { error: daysError } = await supabase.from('routine_days').insert(rows)
  if (daysError) throw daysError
}
