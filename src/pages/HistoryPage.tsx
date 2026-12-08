import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import {
  ChevronDownIcon,
  DownloadIcon,
  LogoutIcon,
  UploadIcon,
} from '../components/icons'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  closeStaleSessions,
  fetchSetLogs,
  fetchWorkoutSessions,
  getPersonalRecords,
  groupLogsByExercise,
} from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import {
  buildBackup,
  downloadBackup,
  importBackup,
  validateBackup,
  type BackupFile,
} from '../lib/backup'
import { formatDateLong, formatDateShort } from '../lib/dates'
import { messageForDataError } from '../lib/errors'
import { formatKg, formatVolume } from '../lib/numbers'
import type { SetLog, WorkoutSession } from '../types'

function SessionCard({
  session,
  logs,
}: {
  session: WorkoutSession
  logs: SetLog[]
}) {
  const [open, setOpen] = useState(false)
  const volume = logs.reduce(
    (total, log) => total + log.weightKg * log.reps,
    0,
  )
  const groups = useMemo(() => groupLogsByExercise(logs), [logs])

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        aria-expanded={open}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-semibold">{session.routineDayName}</p>
            {session.status === 'active' && (
              <span className="shrink-0 rounded-full bg-lime-400/15 px-2 py-0.5 text-[10px] font-semibold text-lime-400">
                EN CURSO
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
            {formatDateShort(session.date)} · {logs.length} series ·{' '}
            {formatVolume(volume)} kg
          </p>
        </div>
        <ChevronDownIcon
          className={`h-5 w-5 shrink-0 text-zinc-500 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="space-y-3 border-t border-zinc-800 px-4 py-3">
          {groups.length === 0 ? (
            <p className="text-sm text-zinc-500">Sin series registradas.</p>
          ) : (
            groups.map((group) => (
              <div key={group.name}>
                <p className="text-xs font-semibold text-zinc-400">
                  {group.name}
                </p>
                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-300 tabular-nums">
                  {group.logs.map((log) => (
                    <span key={log.id}>
                      {formatKg(log.weightKg)} kg × {log.reps}
                    </span>
                  ))}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

export function HistoryPage() {
  const { user, signOut } = useAuth()
  const { toast } = useToast()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [reloadKey, setReloadKey] = useState(0)

  const sessionsQuery = useSupabaseQuery(fetchWorkoutSessions, [reloadKey])
  const logsQuery = useSupabaseQuery(fetchSetLogs, [reloadKey])
  const recordsQuery = useSupabaseQuery(getPersonalRecords, [reloadKey])

  const sessions = sessionsQuery.data
  const allLogs = logsQuery.data
  const records = recordsQuery.data

  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const logsBySession = useMemo(() => {
    const map = new Map<string, SetLog[]>()
    for (const log of allLogs ?? []) {
      const group = map.get(log.sessionId) ?? []
      group.push(log)
      map.set(log.sessionId, group)
    }
    return map
  }, [allLogs])

  const sessionGroups = useMemo(() => {
    const map = new Map<string, WorkoutSession[]>()
    for (const session of sessions ?? []) {
      const group = map.get(session.date) ?? []
      group.push(session)
      map.set(session.date, group)
    }
    return [...map.entries()]
  }, [sessions])

  const handleExport = async () => {
    setExporting(true)
    try {
      const backup = await buildBackup()
      downloadBackup(backup)
      toast('Backup descargado', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setExporting(false)
    }
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      toast('El archivo no es un JSON válido', 'error')
      return
    }

    try {
      setPendingBackup(validateBackup(parsed))
    } catch (error) {
      toast(
        error instanceof Error
          ? error.message
          : 'El archivo no es un backup válido',
        'error',
      )
    }
  }

  const handleConfirmImport = async () => {
    if (!pendingBackup) return
    setImporting(true)
    try {
      await importBackup(pendingBackup)
      await closeStaleSessions().catch(() => undefined)
      setPendingBackup(null)
      setReloadKey((current) => current + 1)
      toast('Datos importados correctamente', 'success')
    } catch (error) {
      toast(messageForDataError(error), 'error')
    } finally {
      setImporting(false)
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
    } catch {
      toast('No se pudo cerrar sesión. Revisa tu conexión.', 'error')
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <>
      <ScreenHeader
        title="Historial"
        subtitle={
          sessions === undefined
            ? 'Cargando…'
            : `${sessions.length} sesiones registradas`
        }
      />

      <div className="space-y-5">
        <section>
          <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Cuenta
          </h2>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-200">
                  {user?.email ?? 'Sesión activa'}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Datos sincronizados con Supabase
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => {
                void handleSignOut()
              }}
              disabled={signingOut}
            >
              <LogoutIcon className="h-4 w-4" />
              {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </Button>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Récords personales
          </h2>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            {recordsQuery.error ? (
              <p className="text-sm text-red-300">{recordsQuery.error}</p>
            ) : records === undefined ? (
              <p className="text-sm text-zinc-500">Calculando…</p>
            ) : records.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Aún no hay registros. Completa tu primera serie para ver tu
                récord.
              </p>
            ) : (
              <div className="divide-y divide-zinc-800">
                {records.map((record) => (
                  <div
                    key={record.exerciseId}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-200">
                        {record.exerciseName}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {record.date ? formatDateShort(record.date) : '—'}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-lime-400 tabular-nums">
                      {formatKg(record.weightKg)} kg × {record.reps}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Sesiones
          </h2>

          {sessionsQuery.error ? (
            <ErrorState
              message={sessionsQuery.error}
              onRetry={sessionsQuery.refresh}
            />
          ) : sessions === undefined ? (
            <InlineLoading message="Cargando historial…" />
          ) : sessions.length === 0 ? (
            <EmptyState
              title="Todavía sin entrenamientos"
              description="Cuando completes series en la pestaña Entrenar aparecerán aquí."
            />
          ) : (
            <div className="space-y-5">
              {sessionGroups.map(([date, daySessions]) => (
                <div key={date}>
                  <p className="mb-2 text-xs font-medium text-zinc-500 first-letter:uppercase">
                    {formatDateLong(date)}
                  </p>
                  <div className="space-y-2">
                    {daySessions.map((session) => (
                      <SessionCard
                        key={session.id}
                        session={session}
                        logs={logsBySession.get(session.id!) ?? []}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Copia de seguridad
          </h2>
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <p className="text-xs text-zinc-500">
              Tus datos se guardan en la nube. Exporta un archivo JSON para
              tener una copia o pasarlos a otra cuenta; al importar se
              reemplazan los datos actuales.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  void handleExport()
                }}
                disabled={exporting}
              >
                <DownloadIcon className="h-4 w-4" />
                {exporting ? 'Exportando…' : 'Exportar'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon className="h-4 w-4" />
                Importar
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                void handleFileChange(event)
              }}
            />
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={pendingBackup != null}
        title="¿Importar copia de seguridad?"
        message={
          pendingBackup
            ? `Se reemplazarán todos los datos actuales por ${pendingBackup.data.exercises.length} ejercicios, ${pendingBackup.data.routineDays.length} rutinas y ${pendingBackup.data.workoutSessions.length} sesiones.`
            : ''
        }
        confirmLabel="Importar"
        danger
        busy={importing}
        onConfirm={() => {
          void handleConfirmImport()
        }}
        onCancel={() => setPendingBackup(null)}
      />
    </>
  )
}
