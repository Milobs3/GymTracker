import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { PasswordChecklist } from '../components/PasswordChecklist'
import { PasswordInput } from '../components/PasswordInput'
import { DumbbellIcon } from '../components/icons'
import { Spinner } from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { messageForAuthError } from '../lib/errors'
import { isStrongPassword } from '../lib/password'

const shellClass =
  'relative flex min-h-dvh flex-col bg-zinc-950 px-5 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]'

function ExpiredLink({ onBack }: { onBack: () => void }) {
  return (
    <div className={shellClass}>
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-lime-400/[0.05] to-transparent" />
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5 text-center shadow-2xl shadow-black/40">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-red-500/15 text-red-400">
            <DumbbellIcon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Enlace no válido</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            El enlace de invitación o recuperación ha caducado o ya se ha usado.
            Solicita uno nuevo desde Supabase o vuelve a iniciar sesión.
          </p>
          <Button variant="primary" className="mt-5 w-full" onClick={onBack}>
            Volver al inicio de sesión
          </Button>
        </div>
      </div>
    </div>
  )
}

export function SetPasswordView() {
  const { session, updatePassword, completePasswordSetup, signOut } = useAuth()
  const { toast } = useToast()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword
  const canSubmit = isStrongPassword(password) && passwordsMatch && !pending

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)

    if (!isStrongPassword(password)) {
      setError('La contraseña no cumple todos los requisitos de seguridad.')
      return
    }
    if (!passwordsMatch) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setPending(true)
    try {
      await updatePassword(password)
      completePasswordSetup()
      toast('Contraseña guardada. ¡Ya puedes entrenar!', 'success')
    } catch (err) {
      setError(messageForAuthError(err))
    } finally {
      setPending(false)
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
    } catch {
      setError('No se pudo cerrar sesión. Revisa tu conexión.')
    } finally {
      setSigningOut(false)
    }
  }

  if (!session) {
    return <ExpiredLink onBack={completePasswordSetup} />
  }

  return (
    <div className={shellClass}>
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-lime-400/[0.05] to-transparent" />

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-lime-400/15 text-lime-400">
            <DumbbellIcon className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Crea tu contraseña</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Has entrado con un enlace de invitación o recuperación. Define una
            contraseña segura para continuar.
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl shadow-black/40">
          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <PasswordInput
              id="set-password"
              label="Nueva contraseña"
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
              placeholder="Mínimo 8 caracteres"
              disabled={pending}
            />

            <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
              <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Seguridad de la contraseña
              </p>
              <PasswordChecklist password={password} />
            </div>

            <PasswordInput
              id="set-password-confirm"
              label="Confirmar contraseña"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
              placeholder="Repite la contraseña"
              disabled={pending}
            />

            {confirmPassword.length > 0 && password !== confirmPassword && (
              <p className="text-xs text-red-300">
                Las contraseñas no coinciden.
              </p>
            )}

            <div aria-live="polite" className="min-h-0">
              {error && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
                  {error}
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={!canSubmit}
            >
              {pending ? (
                <>
                  <Spinner className="h-4 w-4" />
                  Guardando…
                </>
              ) : (
                'Guardar contraseña'
              )}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => {
              void handleSignOut()
            }}
            disabled={signingOut || pending}
            className="mt-3 w-full text-center text-xs font-semibold text-zinc-500 hover:text-zinc-300 disabled:opacity-50"
          >
            {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
          </button>
        </div>
      </div>
    </div>
  )
}
