import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BmiCard } from '../components/BmiCard'
import { Button } from '../components/Button'
import { CalendarMonth } from '../components/CalendarMonth'
import { CalendarWeek } from '../components/CalendarWeek'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import { Sheet } from '../components/Sheet'
import {
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronDownIcon,
  ClockIcon,
  XIcon,
} from '../components/icons'
import { useToast } from '../context/ToastContext'
import {
  createScheduledWorkout,
  fetchRoutineDays,
  fetchScheduledWorkouts,
  fetchUserProfile,
  fetchWorkoutSessionsBetween,
  moveScheduledWorkout,
  updateScheduledWorkout,
  upsertUserProfile,
} from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import {
  addDays,
  buildDayEntry,
  buildMonthGrid,
  buildWeekDays,
  entryMap,
  formatMonthTitle,
  formatWeekTitle,
  parseLocalDate,
  WEEKDAY_LONG,
  type DayEntry,
} from '../lib/calendar'
import { capitalize, formatDateLong, toISODate, todayISO } from '../lib/dates'
import { messageForDataError } from '../lib/errors'
import type { ScheduleStatus, WeeklyPlan } from '../types'

type ViewMode = 'month' | 'week'

const selectClass =
  'h-10 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-100 outline-none focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20'

export function CalendarPage() {
  const navigate = useNavigate()
  const { toast } = useToast()

  const daysQuery = useSupabaseQuery(fetchRoutineDays, [])
  const profileQuery = useSupabaseQuery(fetchUserProfile, [])
  const scheduledQuery = useSupabaseQuery(fetchScheduledWorkouts, [])

  const [view, setView] = useState<ViewMode>('month')
  const [cursor, setCursor] = useState(() => new Date())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [plan, setPlan] = useState<WeeklyPlan>({})
  const [planInitialized, setPlanInitialized] = useState(false)
  const [savingPlan, setSavingPlan] = useState(false)
  const [assignRoutineId, setAssignRoutineId] = useState('')
  const [moveDate, setMoveDate] = useState('')
  const [busyAction, setBusyAction] = useState<string | null>(null)

  const today = todayISO()

  const visibleDates = useMemo(
    () =>
      view === 'month' ? buildMonthGrid(cursor) : buildWeekDays(cursor),
    [view, cursor],
  )

  const startISO = toISODate(visibleDates[0])
  const endISO = toISODate(visibleDates[visibleDates.length - 1])

  const sessionsQuery = useSupabaseQuery(
    () => fetchWorkoutSessionsBetween(startISO, endISO),
    [startISO, endISO],
  )

  const days = daysQuery.data
  const scheduled = scheduledQuery.data
  const sessions = sessionsQuery.data
  const profile = profileQuery.data

  useEffect(() => {
    if (!profile || planInitialized) return
    setPlan(profile.weeklyPlan)
    setPlanInitialized(true)
  }, [profile, planInitialized])

  const input = useMemo(
    () => ({
      scheduled: scheduled ?? [],
      sessions: sessions ?? [],
      weeklyPlan: plan,
      routineDays: days ?? [],
    }),
    [scheduled, sessions, plan, days],
  )

  const entries = useMemo(
    () => entryMap(visibleDates, input),
    [visibleDates, input],
  )

  const selectedEntry = useMemo<DayEntry | null>(() => {
    if (!selectedDate) return null
    return entries.get(selectedDate) ?? buildDayEntry(selectedDate, input)
  }, [selectedDate, entries, input])

  useEffect(() => {
    if (!selectedDate) return
    setAssignRoutineId(selectedEntry?.routineDayId ?? '')
    const parsed = parseLocalDate(selectedDate)
    setMoveDate(parsed ? toISODate(addDays(parsed, 1)) : '')
  }, [selectedDate, selectedEntry])

  const counts = useMemo(() => {
    let completed = 0
    let scheduledCount = 0
    let cancelled = 0
    for (const entry of entries.values()) {
      if (entry.status === 'completed') completed += 1
      if (entry.status === 'scheduled') scheduledCount += 1
      if (entry.status === 'cancelled') cancelled += 1
    }
    return { completed, scheduled: scheduledCount, cancelled }
  }, [entries])

  const queryError =
    daysQuery.error ??
    profileQuery.error ??
    scheduledQuery.error ??
    sessionsQuery.error

  const initialLoading =
    (daysQuery.loading && days === undefined) ||
    (profileQuery.loading && profile === undefined) ||
    (scheduledQuery.loading && scheduled === undefined) ||
    (sessionsQuery.loading && sessions === undefined)

  const retry = () => {
    daysQuery.refresh()
    profileQuery.refresh()
    scheduledQuery.refresh()
    sessionsQuery.refresh()
  }

  const refreshAll = () => {
    scheduledQuery.refresh()
    sessionsQuery.refresh()
    profileQuery.refresh()
  }

  const goToday = () => {
    setCursor(new Date())
    setSelectedDate(today)
  }

  const goPrev = () => {
    if (view === 'month') {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
    } else {
      setCursor(addDays(cursor, -7))
    }
  }

  const goNext = () => {
    if (view === 'month') {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
    } else {
      setCursor(addDays(cursor, 7))
    }
  }

  const setPlanDay = (weekday: number, routineDayId: string) => {
    setPlan((current) => {
      const next: WeeklyPlan = { ...current }
      if (routineDayId) next[String(weekday)] = routineDayId
      else delete next[String(weekday)]
      return next
    })
  }

  const savePlan = async () => {
    setSavingPlan(true)
    try {
      await upsertUserProfile({ weeklyPlan: plan })
      profileQuery.refresh()
      toast('Plan semanal guardado', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setSavingPlan(false)
    }
  }

  const handleSchedule = async () => {
    if (!selectedDate) return
    const routine = days?.find((day) => day.id === assignRoutineId)
    if (!routine) {
      toast('Elige una rutina para programar', 'error')
      return
    }

    setBusyAction('schedule')
    try {
      if (selectedEntry?.scheduled && selectedEntry.status !== 'completed') {
        await updateScheduledWorkout(selectedEntry.scheduled.id!, {
          routineDayId: routine.id ?? null,
          routineName: routine.name,
          status: 'scheduled',
        })
      } else {
        await createScheduledWorkout({
          routineDayId: routine.id ?? null,
          routineName: routine.name,
          date: selectedDate,
          status: 'scheduled',
        })
      }
      refreshAll()
      toast('Entrenamiento programado', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const handleCancel = async () => {
    if (!selectedDate || !selectedEntry) return
    setBusyAction('cancel')
    try {
      if (selectedEntry.scheduled) {
        await updateScheduledWorkout(selectedEntry.scheduled.id!, {
          status: 'cancelled',
        })
      } else if (selectedEntry.status === 'scheduled' && selectedEntry.isImplicit) {
        await createScheduledWorkout({
          routineDayId: selectedEntry.routineDayId,
          routineName: selectedEntry.routineName ?? 'Entrenamiento',
          date: selectedDate,
          status: 'cancelled',
        })
      }
      refreshAll()
      toast('Entrenamiento cancelado. El historial no cambia.', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const handleReactivate = async () => {
    if (!selectedDate || !selectedEntry) return
    setBusyAction('reactivate')
    try {
      if (selectedEntry.scheduled) {
        await updateScheduledWorkout(selectedEntry.scheduled.id!, {
          status: 'scheduled',
        })
      } else if (selectedEntry.routineName) {
        await createScheduledWorkout({
          routineDayId: selectedEntry.routineDayId,
          routineName: selectedEntry.routineName,
          date: selectedDate,
          status: 'scheduled',
        })
      }
      refreshAll()
      toast('Entrenamiento reactivado', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const handleMove = async () => {
    if (!selectedDate || !selectedEntry || !moveDate) return
    if (selectedDate === moveDate) {
      toast('Elige una fecha distinta', 'error')
      return
    }
    if (!selectedEntry.routineName) {
      toast('No hay un entrenamiento que mover', 'error')
      return
    }

    setBusyAction('move')
    try {
      await moveScheduledWorkout({
        sourceId: selectedEntry.scheduled?.id ?? null,
        sourceDate: selectedDate,
        targetDate: moveDate,
        routineDayId: selectedEntry.routineDayId,
        routineName: selectedEntry.routineName,
        sourceIsImplicit: selectedEntry.isImplicit,
      })
      refreshAll()
      setSelectedDate(moveDate)
      toast('Entrenamiento reprogramado', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setBusyAction(null)
    }
  }

  const startGuided = (routineDayId: string | null) => {
    if (!routineDayId) {
      navigate('/?mode=guided')
      return
    }
    navigate(`/?day=${routineDayId}&mode=guided`)
  }

  const startFree = (routineDayId: string | null) => {
    const query = routineDayId
      ? `?day=${routineDayId}&mode=free&start=free`
      : '?mode=free&start=free'
    navigate(query)
  }

  return (
    <>
      <ScreenHeader
        title="Calendario"
        subtitle="Planifica, mueve o cancela tus entrenamientos"
        action={
          <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-0.5">
            {(['month', 'week'] as ViewMode[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setView(item)}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  view === item
                    ? 'bg-lime-400 text-zinc-950'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item === 'month' ? 'Mes' : 'Semana'}
              </button>
            ))}
          </div>
        }
      />

      {queryError ? (
        <ErrorState message={queryError} onRetry={retry} />
      ) : initialLoading ? (
        <InlineLoading message="Cargando calendario…" />
      ) : (
        <div className="space-y-4 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6 lg:space-y-0">
          <section className="min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3 md:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={goPrev}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  aria-label="Anterior"
                >
                  <ChevronLeftIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                  aria-label="Siguiente"
                >
                  <ChevronDownIcon className="h-5 w-5 -rotate-90" />
                </button>
              </div>

              <div className="min-w-0 flex-1 text-center">
                <p className="truncate text-sm font-bold md:text-base">
                  {view === 'month'
                    ? capitalize(formatMonthTitle(cursor))
                    : formatWeekTitle(cursor)}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
                    {counts.scheduled} pendientes
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CheckIcon className="h-2.5 w-2.5 text-lime-400" />
                    {counts.completed} completados
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <XIcon className="h-2.5 w-2.5 text-red-300" />
                    {counts.cancelled} cancelados
                  </span>
                </div>
              </div>

              <Button variant="secondary" size="sm" onClick={goToday}>
                Hoy
              </Button>
            </div>

            {view === 'month' ? (
              <CalendarMonth
                monthDate={cursor}
                today={today}
                entries={entries}
                onSelectDate={setSelectedDate}
              />
            ) : (
              <CalendarWeek
                weekDate={cursor}
                today={today}
                entries={entries}
                onSelectDate={setSelectedDate}
              />
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-zinc-800 pt-3 text-[11px] text-zinc-500">
              <Legend className="bg-lime-400" label="Pendiente" />
              <Legend className="bg-lime-400" label="Completado" check />
              <Legend className="bg-red-400" label="Cancelado" cross />
              <span className="inline-flex items-center gap-1.5">
                <CalendarIcon className="h-3.5 w-3.5" />
                Toca un día para gestionarlo
              </span>
            </div>
          </section>

          <aside className="space-y-4">
            <section>
              <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                Tu perfil
              </h2>
              <BmiCard
                weightKg={profile?.weightKg}
                heightCm={profile?.heightCm}
                age={profile?.age}
                goal={profile?.goal}
                compact
              />
            </section>

            <section>
              <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                Plan semanal
              </h2>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="mb-3 text-xs text-zinc-500">
                  Elige los días que entrenas y la rutina de cada uno. Se
                  aplicarán como pendientes en el calendario.
                </p>
                <div className="space-y-2">
                  {WEEKDAY_LONG.map((label, index) => {
                    const weekday = index + 1
                    return (
                      <div
                        key={label}
                        className="flex items-center gap-2"
                      >
                        <span className="w-16 shrink-0 text-xs font-semibold text-zinc-400">
                          {label}
                        </span>
                        <select
                          value={plan[String(weekday)] ?? ''}
                          onChange={(event) =>
                            setPlanDay(weekday, event.target.value)
                          }
                          className={selectClass}
                          aria-label={`Rutina del ${label}`}
                        >
                          <option value="">Descanso</option>
                          {(days ?? []).map((day) => (
                            <option key={day.id} value={day.id}>
                              {day.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  })}
                </div>
                <Button
                  variant="primary"
                  className="mt-3 w-full"
                  onClick={() => {
                    void savePlan()
                  }}
                  disabled={savingPlan}
                >
                  {savingPlan ? 'Guardando…' : 'Guardar plan semanal'}
                </Button>
              </div>
            </section>
          </aside>
        </div>
      )}

      <Sheet
        open={selectedDate != null}
        onClose={() => setSelectedDate(null)}
        title={
          selectedDate
            ? capitalize(formatDateLong(selectedDate))
            : 'Entrenamiento'
        }
      >
        {selectedEntry && selectedDate && (
          <DayDetail
            entry={selectedEntry}
            selectedDate={selectedDate}
            days={days ?? []}
            assignRoutineId={assignRoutineId}
            onAssignRoutineChange={setAssignRoutineId}
            moveDate={moveDate}
            onMoveDateChange={setMoveDate}
            busyAction={busyAction}
            onStartGuided={() => startGuided(selectedEntry.routineDayId)}
            onStartFree={() => startFree(selectedEntry.routineDayId)}
            onSchedule={() => {
              void handleSchedule()
            }}
            onCancel={() => {
              void handleCancel()
            }}
            onReactivate={() => {
              void handleReactivate()
            }}
            onMove={() => {
              void handleMove()
            }}
            onClose={() => setSelectedDate(null)}
          />
        )}
      </Sheet>
    </>
  )
}

function Legend({
  className,
  label,
  check = false,
  cross = false,
}: {
  className: string
  label: string
  check?: boolean
  cross?: boolean
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {check ? (
        <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-lime-400 text-zinc-950">
          <CheckIcon className="h-2 w-2" />
        </span>
      ) : cross ? (
        <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-red-400/40 text-red-300">
          <XIcon className="h-2 w-2" />
        </span>
      ) : (
        <span className={`h-2 w-2 rounded-full ${className}`} />
      )}
      {label}
    </span>
  )
}

function DayDetail({
  entry,
  selectedDate,
  days,
  assignRoutineId,
  onAssignRoutineChange,
  moveDate,
  onMoveDateChange,
  busyAction,
  onStartGuided,
  onStartFree,
  onSchedule,
  onCancel,
  onReactivate,
  onMove,
  onClose,
}: {
  entry: DayEntry
  selectedDate: string
  days: { id?: string; name: string }[]
  assignRoutineId: string
  onAssignRoutineChange: (value: string) => void
  moveDate: string
  onMoveDateChange: (value: string) => void
  busyAction: string | null
  onStartGuided: () => void
  onStartFree: () => void
  onSchedule: () => void
  onCancel: () => void
  onReactivate: () => void
  onMove: () => void
  onClose: () => void
}) {
  const status = entry.status
  const statusInfo = statusInfoFor(status)
  const canMove = status === 'scheduled' || status === 'cancelled'

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border p-4 ${statusInfo.cardClass}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              {statusInfo.label}
            </p>
            <p className="mt-1 truncate text-lg font-bold">
              {entry.routineName ?? 'Día de descanso'}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {capitalize(formatDateLong(selectedDate))}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusInfo.badgeClass}`}
          >
            {statusInfo.label}
          </span>
        </div>

        {entry.completedSessions.length > 0 && (
          <div className="mt-3 space-y-2">
            {entry.completedSessions.map((session) => (
              <div
                key={session.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950/40 px-3 py-2"
              >
                <p className="text-sm font-semibold">{session.routineDayName}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-zinc-500">
                  <ClockIcon className="h-3 w-3" />
                  {session.durationSeconds != null
                    ? `${Math.round(session.durationSeconds / 60)} min`
                    : 'Completado'}
                  {session.mode === 'free' && ' · modo libre'}
                </p>
                {session.changes && session.changes.length > 0 && (
                  <p className="mt-1 text-[11px] text-amber-200">
                    Cambiaste {session.changes[0].from} por{' '}
                    {session.changes[0].to}
                    {session.changes.length > 1
                      ? ` (+${session.changes.length - 1} más)`
                      : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {status !== 'completed' && (
        <div className="grid gap-2">
          {entry.routineDayId ? (
            <>
              <Button variant="primary" onClick={onStartGuided}>
                Iniciar guiado {entry.routineName ? `· ${entry.routineName}` : ''}
              </Button>
              <Button variant="secondary" onClick={onStartFree}>
                Iniciar modo libre con esta rutina
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={onStartFree}>
              Entrenar libre
            </Button>
          )}

          {(status === 'scheduled' || entry.isImplicit) && (
            <Button
              variant="danger"
              onClick={onCancel}
              disabled={busyAction != null}
            >
              {busyAction === 'cancel'
                ? 'Cancelando…'
                : 'Cancelar / saltar entrenamiento'}
            </Button>
          )}

          {status === 'cancelled' && (
            <Button
              variant="secondary"
              onClick={onReactivate}
              disabled={busyAction != null}
            >
              {busyAction === 'reactivate' ? 'Reactivando…' : 'Reactivar'}
            </Button>
          )}
        </div>
      )}

      {status === 'completed' && (
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Cerrar
        </Button>
      )}

      {status !== 'completed' && (
        <>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/40 p-4">
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
              Programar rutina
            </p>
            <div className="flex gap-2">
              <select
                value={assignRoutineId}
                onChange={(event) => onAssignRoutineChange(event.target.value)}
                className={`${selectClass} h-11 flex-1`}
                aria-label="Rutina para este día"
              >
                <option value="">Elige rutina</option>
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    {day.name}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                className="shrink-0"
                onClick={onSchedule}
                disabled={busyAction != null || !assignRoutineId}
              >
                {busyAction === 'schedule' ? 'Guardando…' : 'Programar'}
              </Button>
            </div>
          </div>

          {canMove && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950/40 p-4">
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                Mover a otra fecha
              </p>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={moveDate}
                  onChange={(event) => onMoveDateChange(event.target.value)}
                  className={`${selectClass} h-11 flex-1`}
                  aria-label="Nueva fecha"
                />
                <Button
                  variant="secondary"
                  className="shrink-0"
                  onClick={onMove}
                  disabled={busyAction != null || !moveDate}
                >
                  {busyAction === 'move' ? 'Moviendo…' : 'Mover'}
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {entry.sessions.some((session) => session.status === 'active') && (
        <p className="text-center text-[11px] text-zinc-500">
          Hay una sesión en curso. Finalízala desde la pantalla principal.
        </p>
      )}

      {entry.completedSessions.length === 0 && status === 'rest' && (
        <EmptyState
          title="Día libre"
          description="No tienes rutina programada. Puedes entrenar libre o asignar una rutina."
        />
      )}
    </div>
  )
}

function statusInfoFor(status: ScheduleStatus | 'rest') {
  if (status === 'completed') {
    return {
      label: 'Completado',
      cardClass: 'border-lime-400/25 bg-lime-400/[0.06]',
      badgeClass: 'border-lime-400/30 bg-lime-400/15 text-lime-400',
    }
  }
  if (status === 'scheduled') {
    return {
      label: 'Pendiente',
      cardClass: 'border-zinc-700 bg-zinc-950/40',
      badgeClass: 'border-lime-400/30 bg-lime-400/15 text-lime-400',
    }
  }
  if (status === 'cancelled') {
    return {
      label: 'Cancelado',
      cardClass: 'border-red-500/20 bg-red-500/[0.04]',
      badgeClass: 'border-red-400/30 bg-red-400/15 text-red-300',
    }
  }
  return {
    label: 'Descanso',
    cardClass: 'border-zinc-800 bg-zinc-950/40',
    badgeClass: 'border-zinc-700 bg-zinc-800 text-zinc-400',
  }
}
