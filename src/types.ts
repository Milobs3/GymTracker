export type ID = string

export interface Exercise {
  id?: ID
  name: string
  muscleGroup?: string
  /** Timestamp en milisegundos. */
  createdAt: number
}

/** Ejercicio configurado dentro de un día de rutina. */
export interface RoutineExercise {
  exerciseId: ID
  targetSets: number
  targetReps: string
  restSeconds: number
}

export interface RoutineDay {
  id?: ID
  name: string
  order: number
  exercises: RoutineExercise[]
  updatedAt: number
}

export interface WorkoutSession {
  id?: ID
  routineDayId: ID | null
  /** Snapshot del nombre: el historial sobrevive a ediciones de la rutina. */
  routineDayName: string
  /** Fecha local en formato YYYY-MM-DD. */
  date: string
  startedAt: number
  finishedAt?: number
  status: 'active' | 'finished'
}

export interface SetLog {
  id?: ID
  sessionId: ID
  exerciseId: ID | null
  /** Snapshot del nombre: el historial sobrevive al borrado del ejercicio. */
  exerciseName: string
  setNumber: number
  weightKg: number
  reps: number
  completedAt: number
}

export interface LastPerformance {
  sessionDate: string | null
  logs: SetLog[]
}

export interface PersonalRecord {
  exerciseId: ID
  exerciseName: string
  weightKg: number
  reps: number
  date: string | null
}
