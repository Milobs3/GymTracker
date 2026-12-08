export type PasswordSetupFlow = 'invite' | 'recovery'

const PENDING_KEY = 'gym-tracker:password-setup-pending'

/**
 * Parámetros que Supabase añade a la URL al volver desde un enlace de auth.
 * Se eliminan después de guardar la contraseña para que recargar la página no
 * vuelva a abrir el flujo.
 */
const AUTH_URL_PARAMS = [
  'access_token',
  'refresh_token',
  'expires_in',
  'expires_at',
  'token_type',
  'provider_token',
  'provider_refresh_token',
  'type',
  'code',
  'error',
  'error_code',
  'error_description',
  'error_uri',
]

/**
 * Detecta si la URL actual viene de una invitación o de un correo de
 * recuperación. Debe llamarse lo antes posible: supabase-js limpia el hash en
 * cuanto procesa la sesión del enlace.
 */
export function detectPasswordSetupFlow(): PasswordSetupFlow | null {
  if (typeof window === 'undefined') return null

  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)

  // Un enlace caducado o inválido no debe abrir el formulario de contraseña.
  const hasError =
    hash.has('error') ||
    hash.has('error_code') ||
    query.has('error') ||
    query.has('error_code')
  if (hasError) return null

  const type = hash.get('type') ?? query.get('type')
  return type === 'invite' || type === 'recovery' ? type : null
}

/**
 * Guarda en la pestaña actual que el usuario debe definir su contraseña. Se usa
 * sessionStorage para que recargar la página no le permita saltarse el paso,
 * pero una nueva pestaña no quede bloqueada indefinidamente.
 */
export function rememberPasswordSetupPending(): void {
  try {
    window.sessionStorage.setItem(PENDING_KEY, '1')
  } catch {
    // El almacenamiento puede estar deshabilitado; el flujo sigue funcionando
    // mientras la URL conserve el tipo.
  }
}

export function isPasswordSetupPending(): boolean {
  try {
    return window.sessionStorage.getItem(PENDING_KEY) === '1'
  } catch {
    return false
  }
}

export function clearPasswordSetupPending(): void {
  try {
    window.sessionStorage.removeItem(PENDING_KEY)
  } catch {
    // Nada que limpiar si el almacenamiento no está disponible.
  }
}

/** Quita de la URL los tokens y parámetros del enlace de auth. */
export function clearAuthParamsFromUrl(): void {
  if (typeof window === 'undefined') return

  const url = new URL(window.location.href)
  for (const name of AUTH_URL_PARAMS) {
    url.searchParams.delete(name)
  }
  url.hash = ''
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`)
}
