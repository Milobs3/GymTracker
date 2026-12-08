import type {
  RoutineDay,
  ScheduledWorkout,
  WeeklyPlan,
  WorkoutSession,
} from '../types'
import { toISODate } from './dates'

export type DayStatus = 'completed' | 'scheduled' | 'cancelled' | 'rest'

export interface DayEntry {
  date: string
  status: DayStatus
  routineDayId: string | null
  routineName: string | null
  scheduled: ScheduledWorkout | null
  /** Proviene del plan semanal y aún no tiene fila propia en Supabase. */
  isImplicit: boolean
  sessions: WorkoutSession[]
  completedSessions: WorkoutSession[]
}

export interface BuildDayEntryInput {
  scheduled: ScheduledWorkout[]
  sessions: WorkoutSession[]
  weeklyPlan: WeeklyPlan
  routineDays: RoutineDay[]
}

export const WEEKDAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
export const WEEKDAY_LONG = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
]

export function parseLocalDate(iso: string): Date | null {
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return null
  const date = new Date(year, month - 1, day)
  return Number.isNaN(date.getTime()) ? null : date
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function startOfWeek(date: Date): Date {
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + diff)
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

/** Lunes como primer día de la semana; siempre 42 celdas (6 semanas). */
export function buildMonthGrid(monthDate: Date): Date[] {
  const start = startOfWeek(startOfMonth(monthDate))
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

export function buildWeekDays(weekDate: Date): Date[] {
  const start = startOfWeek(weekDate)
  return Array.from({ length: 7 }, (_, index) => addDays(start, index))
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** 1 = lunes … 7 = domingo. */
export function isoWeekday(date: Date): number {
  const day = date.getDay()
  return day === 0 ? 7 : day
}

export function weekdayKeyForDate(iso: string): string {
  const date = parseLocalDate(iso)
  return date ? String(isoWeekday(date)) : ''
}

export function formatMonthTitle(date: Date): string {
  return date.toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  })
}

export function formatWeekTitle(date: Date): string {
  const days = buildWeekDays(date)
  const first = days[0]
  const last = days[6]

  if (first.getMonth() === last.getMonth()) {
    return `${first.getDate()} – ${last.getDate()} ${last.toLocaleDateString(
      'es-ES',
      { month: 'long', year: 'numeric' },
    )}`
  }

  return `${first.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  })} – ${last.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`
}

export function buildDayEntry(
  date: string,
  input: BuildDayEntryInput,
): DayEntry {
  const scheduledForDay = input.scheduled.filter((item) => item.date === date)
  const completedRow = scheduledForDay.find(
    (item) => item.status === 'completed',
  )
  const scheduledRow = scheduledForDay.find(
    (item) => item.status === 'scheduled',
  )
  const cancelledRow = scheduledForDay.find(
    (item) => item.status === 'cancelled',
  )

  const daySessions = input.sessions.filter((session) => session.date === date)
  const completedSessions = daySessions.filter(
    (session) => session.status === 'finished',
  )

  if (completedRow || completedSessions.length > 0) {
    const firstSession = completedSessions[0]
    return {
      date,
      status: 'completed',
      routineDayId:
        completedRow?.routineDayId ?? firstSession?.routineDayId ?? null,
      routineName:
        completedRow?.routineName ?? firstSession?.routineDayName ?? null,
      scheduled: completedRow ?? null,
      isImplicit: false,
      sessions: daySessions,
      completedSessions,
    }
  }

  if (scheduledRow) {
    return {
      date,
      status: 'scheduled',
      routineDayId: scheduledRow.routineDayId,
      routineName: scheduledRow.routineName,
      scheduled: scheduledRow,
      isImplicit: false,
      sessions: daySessions,
      completedSessions,
    }
  }

  if (cancelledRow) {
    return {
      date,
      status: 'cancelled',
      routineDayId: cancelledRow.routineDayId,
      routineName: cancelledRow.routineName,
      scheduled: cancelledRow,
      isImplicit: false,
      sessions: daySessions,
      completedSessions,
    }
  }

  const planDayId = input.weeklyPlan[weekdayKeyForDate(date)]
  if (planDayId) {
    const routine = input.routineDays.find((day) => day.id === planDayId)
    if (routine) {
      return {
        date,
        status: 'scheduled',
        routineDayId: routine.id ?? null,
        routineName: routine.name,
        scheduled: null,
        isImplicit: true,
        sessions: daySessions,
        completedSessions,
      }
    }
  }

  return {
    date,
    status: 'rest',
    routineDayId: null,
    routineName: null,
    scheduled: null,
    isImplicit: false,
    sessions: daySessions,
    completedSessions,
  }
}

export function entryMap(
  dates: Date[],
  input: BuildDayEntryInput,
): Map<string, DayEntry> {
  const map = new Map<string, DayEntry>()
  for (const date of dates) {
    const iso = toISODate(date)
    map.set(iso, buildDayEntry(iso, input))
  }
  return map
}
