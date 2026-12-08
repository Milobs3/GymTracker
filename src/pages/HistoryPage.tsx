import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { BmiCard } from '../components/BmiCard'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/ErrorState'
import { InlineLoading } from '../components/InlineLoading'
import { ScreenHeader } from '../components/ScreenHeader'
import { Sheet } from '../components/Sheet'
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
  fetchUserProfile,
  fetchWorkoutSessions,
  getPersonalRecords,
  groupLogsByExercise,
  upsertUserProfile,
} from '../db/queries'
import { useSupabaseQuery } from '../hooks/useSupabaseQuery'
import {
  buildBackup,
  downloadBackup,
  importBackup,
  validateBackup,
  type BackupFile,
} from '../lib/backup'
import {
  formatDateLong,
  formatDateShort,
  formatDuration,
} from '../lib/dates'
import { messageForDataError } from '../lib/errors'
import {
  formatKg,
  formatVolume,
  parseAge,
  parseHeightCm,
  parseWeight,
} from '../lib/numbers'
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
            {session.mode === 'free' && (
              <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                LIBRE
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
            {formatDateShort(session.date)} · {logs.length} series ·{' '}
            {formatVolume(volume)} kg
            {session.durationSeconds != null
              ? ` · ${formatDuration(session.durationSeconds)}`
              : ''}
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

          {session.changes && session.changes.length > 0 && (
            <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2">
              {session.changes.map((change) => (
                <p
                  key={`${change.from}-${change.to}`}
                  className="text-[11px] text-amber-200"
                >
                  Cambiaste <strong>{change.from}</strong> por{' '}
                  <strong>{change.to}</strong>
                </p>
              ))}
            </div>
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
  const profileQuery = useSupabaseQuery(fetchUserProfile, [reloadKey])

  const sessions = sessionsQuery.data
  const allLogs = logsQuery.data
  const records = recordsQuery.data
  const profile = profileQuery.data

  const [pendingBackup, setPendingBackup] = useState<BackupFile | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [weightInput, setWeightInput] = useState('')
  const [heightInput, setHeightInput] = useState('')
  const [ageInput, setAgeInput] = useState('')
  const [goalInput, setGoalInput] = useState('')
  const [profileError, setProfileError] = useState('')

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

  const openProfileEditor = () => {
    setWeightInput(profile?.weightKg != null ? String(profile.weightKg) : '')
    setHeightInput(profile?.heightCm != null ? String(profile.heightCm) : '')
    setAgeInput(profile?.age != null ? String(profile.age) : '')
    setGoalInput(profile?.goal ?? '')
    setProfileError('')
    setProfileOpen(true)
  }

  const saveProfile = async () => {
    const weight = parseWeight(weightInput)
    const height = parseHeightCm(heightInput)
    if (weight == null) {
      setProfileError('Introduce un peso válido en kg.')
      return
    }
    if (height == null) {
      setProfileError('Introduce una estatura válida en cm.')
      return
    }
    const age = ageInput.trim() === '' ? null : parseAge(ageInput)
    if (ageInput.trim() !== '' && age == null) {
      setProfileError('La edad debe estar entre 10 y 100.')
      return
    }

    setSavingProfile(true)
    setProfileError('')
    try {
      await upsertUserProfile({
        weightKg: weight,
        heightCm: height,
        age,
        goal: goalInput.trim() === '' ? null : goalInput.trim(),
      })
      profileQuery.refresh()
      setProfileOpen(false)
      toast('Perfil corporal actualizado', 'success')
    } catch (error) {
      setProfileError(messageForDataError(error))
    } finally {
      setSavingProfile(false)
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

      <div className="space-y-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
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
            Perfil corporal
          </h2>
          {profileQuery.error ? (
            <p className="rounded-2xl border border-red-500/25 bg-red-500/5 p-4 text-sm text-red-300">
              {profileQuery.error}
            </p>
          ) : profile === undefined ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-sm text-zinc-500">
              Cargando perfil…
            </div>
          ) : profile === null ? (
            <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/60 p-4">
              <p className="text-sm text-zinc-400">
                Completa tu perfil corporal para calcular el IMC.
              </p>
              <Button
                variant="secondary"
                className="mt-3 w-full"
                onClick={openProfileEditor}
              >
                Completar perfil
              </Button>
            </div>
          ) : (
            <>
              <BmiCard
                weightKg={profile.weightKg}
                heightCm={profile.heightCm}
                age={profile.age}
                goal={profile.goal}
                onEdit={openProfileEditor}
              />
              <Button
                variant="secondary"
                className="mt-2 w-full"
                onClick={openProfileEditor}
              >
                Actualizar peso y datos
              </Button>
            </>
          )}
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

        <section className="lg:col-span-2">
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

      <Sheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Actualizar perfil corporal"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Peso (kg)
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={weightInput}
                onChange={(event) => setWeightInput(event.target.value)}
                className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-3.5 text-base font-semibold text-zinc-100 tabular-nums outline-none focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Estatura (cm)
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={heightInput}
                onChange={(event) => setHeightInput(event.target.value)}
                className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-3.5 text-base font-semibold text-zinc-100 tabular-nums outline-none focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Edad (opcional)
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={ageInput}
                onChange={(event) => setAgeInput(event.target.value)}
                className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-3.5 text-base font-semibold text-zinc-100 tabular-nums outline-none focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Objetivo (opcional)
              </span>
              <input
                type="text"
                autoComplete="off"
                value={goalInput}
                onChange={(event) => setGoalInput(event.target.value)}
                placeholder="Ganar músculo…"
                className="h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-3.5 text-base font-semibold text-zinc-100 outline-none placeholder:font-normal placeholder:text-zinc-600 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20"
              />
            </label>
          </div>

          <BmiCard
            weightKg={parseWeight(weightInput) ?? undefined}
            heightCm={parseHeightCm(heightInput) ?? undefined}
            age={parseAge(ageInput) ?? undefined}
            goal={goalInput || undefined}
            compact
          />

          {profileError && (
            <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {profileError}
            </p>
          )}

          <Button
            variant="primary"
            className="w-full"
            onClick={() => {
              void saveProfile()
            }}
            disabled={savingProfile}
          >
            {savingProfile ? 'Guardando…' : 'Guardar cambios'}
          </Button>
          <p className="text-center text-[11px] text-zinc-600">
            El IMC se recalcula automáticamente con tu nuevo peso.
          </p>
        </div>
      </Sheet>
    </>
  )
}
