export type ID = string

/** Cómo se registró el entrenamiento. */
export type TrainingMode = 'guided' | 'free'

/** Estado de una entrada del calendario. */
export type ScheduleStatus = 'scheduled' | 'completed' | 'cancelled'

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

/** Cambio de ejercicio durante una sesión libre. */
export interface ExerciseChange {
  from: string
  to: string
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
  /** Duración total en segundos (solo sesiones terminadas). */
  durationSeconds?: number
  mode?: TrainingMode
  /** Cambios de ejercicio registrados en modo libre. */
  changes?: ExerciseChange[]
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

/** Mapa de día ISO de la semana (1 = lunes … 7 = domingo) a rutina. */
export type WeeklyPlan = Record<string, ID | undefined>

/** Perfil corporal del usuario. */
export interface UserProfile {
  weightKg?: number
  heightCm?: number
  age?: number
  goal?: string
  weeklyPlan: WeeklyPlan
  updatedAt: number
}

/** Entrenamiento planificado en una fecha concreta. */
export interface ScheduledWorkout {
  id?: ID
  routineDayId: ID | null
  routineName: string
  /** Fecha local en formato YYYY-MM-DD. */
  date: string
  status: ScheduleStatus
  mode: TrainingMode
  sessionId?: ID | null
  updatedAt: number
}
