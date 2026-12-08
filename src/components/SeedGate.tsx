import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { closeStaleSessions } from '../db/queries'
import { ensureUserSeeded } from '../db/seed'
import { messageForDataError } from '../lib/errors'
import { Button } from './Button'
import { LoadingScreen } from './LoadingScreen'

/**
 * Prepara los datos del usuario antes de mostrar la app:
 * 1. Si no tiene ejercicios ni rutinas, inserta la rutina base en Supabase.
 * 2. Cierra sesiones de entrenamiento que quedaron abiertas en días pasados.
 */
export function SeedGate({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const userId = user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let active = true
    setStatus('loading')
    setError('')

    ensureUserSeeded(userId)
      .then(() =>
        // Best-effort: no bloqueamos el arranque si esta limpieza falla.
        closeStaleSessions().catch(() => undefined),
      )
      .then(() => {
        if (active) setStatus('ready')
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(messageForDataError(err))
        setStatus('error')
      })

    return () => {
      active = false
    }
  }, [userId, attempt])

  if (!userId) return null

  if (status === 'loading') {
    return <LoadingScreen message="Preparando tus datos…" />
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-950 px-6">
        <div className="w-full max-w-md space-y-4 text-center">
          <h1 className="text-lg font-bold">No se pudieron cargar tus datos</h1>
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
          <p className="text-[11px] text-zinc-600">
            Si es la primera vez, comprueba que ejecutaste{' '}
            <code className="text-zinc-500">supabase/schema.sql</code> en tu proyecto.
          </p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
