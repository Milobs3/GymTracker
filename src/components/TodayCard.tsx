import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { DayEntry } from '../lib/calendar'
import { capitalize, formatDateLong, formatDuration, formatTimer } from '../lib/dates'
import { formatKg } from '../lib/numbers'
import type { SetLog, WorkoutSession } from '../types'
import { Button } from './Button'
import { CalendarIcon, CheckIcon, ClockIcon, DumbbellIcon } from './icons'

interface TodayCardProps {
  today: string
  entry: DayEntry | null
  sessions: WorkoutSession[]
  logs: SetLog[]
  freeActive: boolean
  freeStartedAt?: number
  onStartGuided: () => void
  onStartFree: () => void
  onResumeFree: () => void
}

export function TodayCard({
  today,
  entry,
  sessions,
  logs,
  freeActive,
  freeStartedAt,
  onStartGuided,
  onStartFree,
  onResumeFree,
}: TodayCardProps) {
  const finished = sessions.filter((session) => session.status === 'finished')
  const activeGuided = sessions.filter((session) => session.status === 'active')

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!freeActive || freeStartedAt == null) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [freeActive, freeStartedAt])

  const summary = useMemo(() => {
    const volume = logs.reduce(
      (total, log) => total + log.weightKg * log.reps,
      0,
    )
    const duration = finished.reduce((total, session) => {
      if (session.durationSeconds != null) return total + session.durationSeconds
      if (session.finishedAt != null) {
        return total + Math.max(0, (session.finishedAt - session.startedAt) / 1000)
      }
      return total
    }, 0)
    return { volume, sets: logs.length, duration }
  }, [finished, logs])

  const freeElapsed =
    freeActive && freeStartedAt != null
      ? Math.max(0, Math.floor((now - freeStartedAt) / 1000))
      : 0

  let badge = 'Descanso'
  let badgeClass = 'border-zinc-700 bg-zinc-800 text-zinc-400'
  let title = 'Día de descanso'
  let subtitle = 'Aprovecha para recuperar o entrena de forma libre.'
  let icon = <DumbbellIcon className="h-5 w-5" />

  if (freeActive) {
    badge = 'En curso'
    badgeClass = 'border-lime-400/30 bg-lime-400/15 text-lime-400'
    title = 'Sesión libre en curso'
    subtitle = 'Tu cronómetro sigue corriendo en segundo plano.'
    icon = <ClockIcon className="h-5 w-5" />
  } else if (finished.length > 0) {
    badge = 'Completado'
    badgeClass = 'border-lime-400/30 bg-lime-400/15 text-lime-400'
    title = entry?.routineName ?? finished[0].routineDayName
    subtitle = 'Entrenamiento de hoy completado.'
    icon = <CheckIcon className="h-5 w-5" />
  } else if (activeGuided.length > 0) {
    badge = 'En curso'
    badgeClass = 'border-lime-400/30 bg-lime-400/15 text-lime-400'
    title = activeGuided[0].routineDayName
    subtitle = 'Tienes una sesión guiada abierta.'
    icon = <ClockIcon className="h-5 w-5" />
  } else if (entry?.status === 'scheduled') {
    badge = 'Pendiente'
    badgeClass = 'border-lime-400/30 bg-lime-400/15 text-lime-400'
    title = entry.routineName ?? 'Entrenamiento pendiente'
    subtitle = 'Tu rutina te espera. ¿Empezamos?'
    icon = <DumbbellIcon className="h-5 w-5" />
  } else if (entry?.status === 'cancelled') {
    badge = 'Cancelado'
    badgeClass = 'border-red-400/30 bg-red-400/15 text-red-300'
    title = entry.routineName ?? 'Entrenamiento cancelado'
    subtitle = 'Hoy no toca rutina, pero puedes entrenar libre.'
    icon = <CalendarIcon className="h-5 w-5" />
  }

  return (
    <section className="mb-4 overflow-hidden rounded-3xl border border-lime-400/20 bg-gradient-to-br from-lime-400/[0.13] via-zinc-900 to-zinc-900">
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-lime-400">
            <CalendarIcon className="h-4 w-4" />
            <span className="text-[11px] font-semibold tracking-wider uppercase">
              Hoy
            </span>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${badgeClass}`}
          >
            {badge}
          </span>
        </div>

        <p className="mt-2 text-sm font-medium text-zinc-400 first-letter:uppercase">
          {formatDateLong(today)}
        </p>
        <div className="mt-1 flex items-center gap-2">
          <span className="text-lime-400">{icon}</span>
          <h2 className="min-w-0 truncate text-2xl font-bold tracking-tight">
            {title}
          </h2>
        </div>
        <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>

        {freeActive && (
          <div className="mt-4 rounded-2xl border border-lime-400/20 bg-zinc-950/50 p-4">
            <p className="text-3xl font-bold tabular-nums">
              {formatTimer(freeElapsed)}
            </p>
            <p className="text-xs text-zinc-500">tiempo de sesión</p>
          </div>
        )}

        {!freeActive && finished.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <SummaryStat
              label="Duración"
              value={formatDuration(summary.duration)}
            />
            <SummaryStat label="Series" value={`${summary.sets}`} />
            <SummaryStat
              label="Volumen"
              value={`${formatKg(summary.volume)} kg`}
            />
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {freeActive ? (
            <Button variant="primary" onClick={onResumeFree}>
              <ClockIcon className="h-4 w-4" />
              Continuar sesión
            </Button>
          ) : finished.length > 0 ? (
            <>
              <Link
                to="/historial"
                className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-lime-400 px-4 text-sm font-semibold text-zinc-950 hover:bg-lime-300 sm:flex-none"
              >
                Ver historial
              </Link>
              <Button variant="secondary" onClick={onStartFree}>
                Entrenar libre
              </Button>
            </>
          ) : activeGuided.length > 0 ? (
            <Button variant="primary" onClick={onStartGuided}>
              <DumbbellIcon className="h-4 w-4" />
              Continuar sesión
            </Button>
          ) : entry?.status === 'scheduled' ? (
            <>
              <Button variant="primary" className="flex-1" onClick={onStartGuided}>
                <DumbbellIcon className="h-4 w-4" />
                Iniciar {entry.routineName ?? 'entrenamiento'}
              </Button>
              <Button variant="secondary" onClick={onStartFree}>
                Modo libre
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" onClick={onStartFree}>
                <DumbbellIcon className="h-4 w-4" />
                Entrenar libre
              </Button>
              <Link
                to="/calendario"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-zinc-800 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
              >
                Planificar
              </Link>
            </>
          )}
        </div>

        {!freeActive && (
          <p className="mt-3 text-[11px] text-zinc-500 first-letter:uppercase">
            {capitalize(formatDateLong(today))}
          </p>
        )}
      </div>
    </section>
  )
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-2.5 py-2">
      <p className="text-[10px] font-medium tracking-wide text-zinc-500 uppercase">
        {label}
      </p>
      <p className="mt-0.5 truncate text-sm font-bold tabular-nums">{value}</p>
    </div>
  )
}
