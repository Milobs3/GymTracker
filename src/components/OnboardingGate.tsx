import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { fetchUserProfile, upsertUserProfile } from '../db/queries'
import { calculateBmi } from '../lib/bmi'
import { messageForDataError } from '../lib/errors'
import { parseAge, parseHeightCm, parseWeight } from '../lib/numbers'
import { BmiCard } from './BmiCard'
import { Button } from './Button'
import { LoadingScreen } from './LoadingScreen'
import { DumbbellIcon } from './icons'

const GOALS = ['Ganar músculo', 'Perder grasa', 'Mantener', 'Fuerza']

const inputClass =
  'h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-900 px-3.5 text-base font-semibold text-zinc-100 tabular-nums outline-none placeholder:font-normal placeholder:text-zinc-600 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20'

/**
 * Bloquea la app hasta que el usuario guarde sus datos corporales la primera
 * vez. Después deja pasar el resto de la aplicación.
 */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const { signOut } = useAuth()
  const { toast } = useToast()

  const [status, setStatus] = useState<
    'loading' | 'error' | 'form' | 'ready'
  >('loading')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [age, setAge] = useState('')
  const [goal, setGoal] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    setStatus('loading')
    setError('')

    fetchUserProfile()
      .then((loaded) => {
        if (!active) return
        if (loaded?.weightKg != null && loaded.heightCm != null) {
          setStatus('ready')
          return
        }
        setWeight(loaded?.weightKg != null ? String(loaded.weightKg) : '')
        setHeight(loaded?.heightCm != null ? String(loaded.heightCm) : '')
        setAge(loaded?.age != null ? String(loaded.age) : '')
        setGoal(loaded?.goal ?? '')
        setStatus('form')
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(messageForDataError(err))
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [attempt])

  const weightValue = parseWeight(weight)
  const heightValue = parseHeightCm(height)
  const bmi = calculateBmi(weightValue, heightValue)

  const handleSubmit = async () => {
    if (weightValue == null) {
      setError('Introduce un peso válido en kg.')
      return
    }
    if (heightValue == null) {
      setError('Introduce una estatura válida en cm (entre 80 y 260).')
      return
    }

    const ageValue = age.trim() === '' ? null : parseAge(age)
    if (age.trim() !== '' && ageValue == null) {
      setError('La edad debe ser un número entre 10 y 100.')
      return
    }

    setSaving(true)
    setError('')
    try {
      await upsertUserProfile({
        weightKg: weightValue,
        heightCm: heightValue,
        age: ageValue,
        goal: goal.trim() === '' ? null : goal.trim(),
      })
      setStatus('ready')
      toast('Perfil corporal guardado', 'success')
    } catch (err) {
      setError(messageForDataError(err))
    } finally {
      setSaving(false)
    }
  }

  if (status === 'loading') {
    return <LoadingScreen message="Cargando tu perfil…" />
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-center">
          <h1 className="text-lg font-bold">No se pudo cargar tu perfil</h1>
          <p className="text-sm text-zinc-400">{error}</p>
          <div className="flex flex-col gap-2">
            <Button
              variant="primary"
              onClick={() => setAttempt((current) => current + 1)}
            >
              Reintentar
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                void signOut()
              }}
            >
              Cerrar sesión
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-600">
            Si es la primera vez con estas funciones, ejecuta{' '}
            <code className="text-zinc-400">supabase_schema_update.sql</code>{' '}
            en el SQL Editor de Supabase.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'ready') {
    return <>{children}</>
  }

  return (
    <div className="min-h-dvh px-4 py-8 md:flex md:items-center md:justify-center md:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-400/15 text-lime-400">
            <DumbbellIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Tu perfil corporal
            </h1>
            <p className="text-xs text-zinc-500">
              Un último paso para personalizar tu progreso
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
            <p className="text-[11px] font-semibold tracking-wider text-lime-400 uppercase">
              Obligatorio
            </p>
            <p className="mt-1 text-sm text-zinc-400">
              Necesitamos tu peso y estatura para calcular el IMC y preparar tu
              calendario. Podrás actualizarlo cuando quieras.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                  Peso (kg)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={weight}
                  onChange={(event) => setWeight(event.target.value)}
                  placeholder="72,5"
                  className={inputClass}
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
                  value={height}
                  onChange={(event) => setHeight(event.target.value)}
                  placeholder="178"
                  className={inputClass}
                />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                  Edad (opcional)
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={age}
                  onChange={(event) => setAge(event.target.value)}
                  placeholder="28"
                  className={inputClass}
                />
              </label>
              <div>
                <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                  Objetivo (opcional)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {GOALS.map((item) => {
                    const active = goal === item
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setGoal(active ? '' : item)}
                        className={`min-h-9 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-lime-400/50 bg-lime-400/15 text-lime-400'
                            : 'border-zinc-700 bg-zinc-800/60 text-zinc-400'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {error && (
              <p className="mt-3 rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </p>
            )}

            <Button
              variant="primary"
              className="mt-4 w-full"
              onClick={() => {
                void handleSubmit()
              }}
              disabled={saving || bmi == null}
            >
              {saving ? 'Guardando…' : 'Guardar y empezar'}
            </Button>
            <p className="mt-2 text-center text-[11px] text-zinc-600">
              Se guarda en tu cuenta de Supabase y solo lo ves tú.
            </p>
            <button
              type="button"
              onClick={() => {
                void signOut()
              }}
              className="mt-2 w-full text-center text-[11px] font-medium text-zinc-500 hover:text-zinc-300"
            >
              Cerrar sesión
            </button>
          </div>

          <div className="space-y-3">
            <BmiCard weightKg={weightValue ?? undefined} heightCm={heightValue ?? undefined} age={parseAge(age) ?? undefined} goal={goal || undefined} />
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 text-xs leading-relaxed text-zinc-500">
              <p className="font-semibold text-zinc-300">¿Cómo lo calculamos?</p>
              <p className="mt-1">
                IMC = peso (kg) ÷ estatura (m)². Es una referencia general, no
                un diagnóstico médico.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
