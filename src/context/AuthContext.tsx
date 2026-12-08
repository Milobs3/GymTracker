import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import {
  clearAuthParamsFromUrl,
  clearPasswordSetupPending,
  isPasswordSetupPending,
  rememberPasswordSetupPending,
} from '../lib/auth-links'
import { initialPasswordSetupFlow, supabase } from '../lib/supabase'

interface SignUpResult {
  needsConfirmation: boolean
}

interface AuthContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  /** Hay un enlace de invitación/recuperación pendiente de definir clave. */
  requiresPasswordSetup: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<SignUpResult>
  signOut: () => Promise<void>
  updatePassword: (password: string) => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  /** Cierra el flujo obligatorio y limpia los parámetros del enlace. */
  completePasswordSetup: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function initialRequiresPasswordSetup(): boolean {
  if (initialPasswordSetupFlow) {
    rememberPasswordSetupPending()
    return true
  }
  return isPasswordSetupPending()
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [requiresPasswordSetup, setRequiresPasswordSetup] = useState(
    initialRequiresPasswordSetup,
  )

  useEffect(() => {
    let active = true

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setSession(data.session)
        setLoading(false)
      })
      .catch(() => {
        if (active) setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // El callback debe ser síncrono: hacer await aquí puede bloquear
      // el cliente de Supabase.
      if (event === 'PASSWORD_RECOVERY') {
        rememberPasswordSetupPending()
        setRequiresPasswordSetup(true)
      }
      if (event === 'SIGNED_OUT') {
        clearPasswordSetupPending()
        clearAuthParamsFromUrl()
        setRequiresPasswordSetup(false)
      }
      setSession(nextSession)
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const completePasswordSetup = useCallback(() => {
    clearPasswordSetupPending()
    clearAuthParamsFromUrl()
    setRequiresPasswordSetup(false)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      requiresPasswordSetup,
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) throw error
      },
      async signUp(email, password) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            // Vuelve a la app al pulsar el enlace del correo de confirmación.
            emailRedirectTo: `${window.location.origin}/`,
          },
        })
        if (error) throw error
        return { needsConfirmation: data.session == null }
      },
      async signOut() {
        const { error } = await supabase.auth.signOut()
        if (error) throw error
        clearPasswordSetupPending()
        clearAuthParamsFromUrl()
        setRequiresPasswordSetup(false)
      },
      async updatePassword(password) {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
      },
      async requestPasswordReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/`,
        })
        if (error) throw error
      },
      completePasswordSetup,
    }),
    [session, loading, requiresPasswordSetup, completePasswordSetup],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider')
  }
  return context
}
