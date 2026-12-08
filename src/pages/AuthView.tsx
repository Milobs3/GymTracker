import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { DumbbellIcon } from '../components/icons'
import { PasswordChecklist } from '../components/PasswordChecklist'
import { PasswordInput } from '../components/PasswordInput'
import { Spinner } from '../components/Spinner'
import { useAuth } from '../context/AuthContext'
import { messageForAuthError } from '../lib/errors'
import { isStrongPassword } from '../lib/password'

type Mode = 'login' | 'signup'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const inputClass =
  'h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/70 px-3.5 text-base text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20 disabled:opacity-60'

export function AuthView() {
  const { signIn, signUp, requestPasswordReset } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    // Supabase devuelve los errores del enlace de confirmación en el hash.
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const query = new URLSearchParams(window.location.search)
    const code = hash.get('error_code') ?? query.get('error_code')
    const description =
      hash.get('error_description') ?? query.get('error_description')

    if (!code && !description) return

    setError(
      code === 'otp_expired'
        ? 'El enlace de confirmación ha caducado. Solicita un correo de confirmación nuevo e inténtalo otra vez.'
        : (description?.replace(/\+/g, ' ') ??
          'No se pudo verificar el correo. Inténtalo de nuevo.'),
    )
    setMode('login')
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  const switchMode = (next: Mode) => {
    if (next === mode) return
    setMode(next)
    setPassword('')
    setConfirmPassword('')
    setError(null)
    setNotice(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setNotice(null)

    const cleanEmail = email.trim()

    if (!cleanEmail) {
      setError('Escribe tu email.')
      return
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('El email no parece válido.')
      return
    }

    if (mode === 'login') {
      if (!password) {
        setError('Escribe tu contraseña.')
        return
      }
    } else {
      if (!isStrongPassword(password)) {
        setError('La contraseña no cumple todos los requisitos de seguridad.')
        return
      }
      if (password !== confirmPassword) {
        setError('Las contraseñas no coinciden.')
        return
      }
    }

    setPending(true)
    try {
      if (mode === 'login') {
        await signIn(cleanEmail, password)
      } else {
        const { needsConfirmation } = await signUp(cleanEmail, password)
        if (needsConfirmation) {
          setNotice(
            'Cuenta creada. Revisa tu correo para confirmarla y después inicia sesión.',
          )
          setMode('login')
          setPassword('')
          setConfirmPassword('')
        } else {
          setNotice('Cuenta creada. ¡Bienvenido!')
        }
      }
    } catch (err) {
      setError(messageForAuthError(err))
    } finally {
      setPending(false)
    }
  }

  const handleForgotPassword = async () => {
    setError(null)
    setNotice(null)

    const cleanEmail = email.trim()
    if (!cleanEmail) {
      setError('Escribe tu email para enviarte el enlace de recuperación.')
      return
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('El email no parece válido.')
      return
    }

    setResetting(true)
    try {
      await requestPasswordReset(cleanEmail)
      setNotice(
        'Si existe una cuenta con ese email, te hemos enviado un enlace para crear una contraseña nueva. Revisa tu bandeja de entrada.',
      )
    } catch (err) {
      setError(messageForAuthError(err))
    } finally {
      setResetting(false)
    }
  }

  const isLogin = mode === 'login'
  const disabled = pending || resetting
  const canSubmit = isLogin
    ? !disabled
    : !disabled &&
      isStrongPassword(password) &&
      confirmPassword.length > 0 &&
      password === confirmPassword

  return (
    <div className="relative flex min-h-dvh flex-col bg-zinc-950 px-5 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-lime-400/[0.05] to-transparent" />

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-lime-400/15 text-lime-400">
            <DumbbellIcon className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Gym Tracker</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Tus rutinas y series, sincronizadas y solo para ti.
          </p>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl shadow-black/40">
          <div
            className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-zinc-950/70 p-1"
            role="tablist"
            aria-label="Acceso"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isLogin}
              onClick={() => switchMode('login')}
              className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
                isLogin
                  ? 'bg-zinc-800 text-lime-400'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isLogin}
              onClick={() => switchMode('signup')}
              className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
                !isLogin
                  ? 'bg-zinc-800 text-lime-400'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                disabled={disabled}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="tucorreo@ejemplo.com"
                className={inputClass}
              />
            </div>

            <PasswordInput
              id="auth-password"
              label="Contraseña"
              value={password}
              onChange={setPassword}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              placeholder={isLogin ? 'Tu contraseña' : 'Mínimo 8 caracteres'}
              disabled={disabled}
            />

            {isLogin ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    void handleForgotPassword()
                  }}
                  disabled={disabled}
                  className="text-xs font-semibold text-zinc-400 hover:text-lime-400 disabled:opacity-50"
                >
                  {resetting ? 'Enviando enlace…' : '¿Olvidaste tu contraseña?'}
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2.5">
                  <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                    Seguridad de la contraseña
                  </p>
                  <PasswordChecklist password={password} />
                </div>

                <PasswordInput
                  id="auth-password-confirm"
                  label="Confirmar contraseña"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                  placeholder="Repite la contraseña"
                  disabled={disabled}
                />

                {confirmPassword.length > 0 &&
                  password !== confirmPassword && (
                    <p className="text-xs text-red-300">
                      Las contraseñas no coinciden.
                    </p>
                  )}
              </>
            )}

            <div aria-live="polite" className="min-h-0">
              {error && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-sm text-red-300">
                  {error}
                </p>
              )}
              {notice && (
                <p className="rounded-xl border border-lime-400/25 bg-lime-400/10 px-3 py-2.5 text-sm text-lime-300">
                  {notice}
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
                  {isLogin ? 'Entrando…' : 'Creando cuenta…'}
                </>
              ) : isLogin ? (
                'Entrar'
              ) : (
                'Crear cuenta'
              )}
            </Button>
          </form>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-zinc-500">
            {isLogin
              ? '¿No tienes cuenta? Cambia a «Crear cuenta».'
              : 'Al registrarte podrás entrenar desde cualquier dispositivo.'}
          </p>
        </div>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-zinc-600">
          Datos protegidos con RLS en Supabase: cada cuenta solo puede ver y
          modificar sus propios entrenamientos.
        </p>
      </div>
    </div>
  )
}
