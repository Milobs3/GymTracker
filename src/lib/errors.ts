interface ErrorLike {
  message?: unknown
  code?: unknown
  status?: unknown
  name?: unknown
}

function normalize(error: unknown): ErrorLike {
  if (typeof error === 'object' && error !== null) return error as ErrorLike
  if (typeof error === 'string') return { message: error }
  return {}
}

function rawMessage(error: unknown): string {
  const message = normalize(error).message
  return typeof message === 'string' ? message : ''
}

function isNetworkError(error: unknown): boolean {
  const normalized = normalize(error)
  const message = rawMessage(error).toLowerCase()
  const name = typeof normalized.name === 'string' ? normalized.name : ''

  return (
    name === 'TypeError' ||
    name === 'AuthRetryableFetchError' ||
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('network request failed') ||
    message.includes('load failed') ||
    message.includes('fetch failed')
  )
}

export const OFFLINE_MESSAGE =
  'No hay conexión. Revisa tu internet e inténtalo de nuevo.'

/** Traduce errores de autenticación de Supabase a mensajes claros en español. */
export function messageForAuthError(error: unknown): string {
  if (isNetworkError(error)) return OFFLINE_MESSAGE

  const normalized = normalize(error)
  const message = rawMessage(error).toLowerCase()
  const code = typeof normalized.code === 'string' ? normalized.code : ''

  if (message.includes('invalid login credentials')) {
    return 'Email o contraseña incorrectos.'
  }
  if (message.includes('email not confirmed')) {
    return 'Tienes que confirmar tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.'
  }
  if (message.includes('user already registered')) {
    return 'Ya existe una cuenta con ese email. Inicia sesión.'
  }
  if (
    message.includes('new password should be different') ||
    message.includes('same password')
  ) {
    return 'La nueva contraseña no puede ser igual a la anterior.'
  }
  if (
    message.includes('auth session missing') ||
    message.includes('session missing') ||
    message.includes('user not found') ||
    message.includes('email link is invalid') ||
    message.includes('has expired') ||
    message.includes('token has expired')
  ) {
    return 'El enlace ha caducado o no es válido. Solicita uno nuevo.'
  }
  if (
    message.includes('weak password') ||
    message.includes('password is too weak')
  ) {
    return 'La contraseña es demasiado débil. Usa al menos 8 caracteres, una mayúscula, un número y un carácter especial.'
  }
  if (
    message.includes('password should be at least') ||
    message.includes('password is too short')
  ) {
    return 'La contraseña debe tener al menos 8 caracteres.'
  }
  if (message.includes('unable to validate email') || message.includes('invalid email')) {
    return 'El email no es válido.'
  }
  if (message.includes('signups not allowed')) {
    return 'El registro está desactivado en este proyecto.'
  }
  if (message.includes('rate limit') || code === 'over_email_send_rate_limit') {
    return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
  }
  if (message.includes('jwt') || message.includes('token')) {
    return 'La sesión ha caducado. Vuelve a iniciar sesión.'
  }

  return rawMessage(error) || 'Ha ocurrido un error inesperado.'
}

/** Traduce errores de datos (red, permisos, esquema) a mensajes claros. */
export function messageForDataError(error: unknown): string {
  if (isNetworkError(error)) return OFFLINE_MESSAGE

  const normalized = normalize(error)
  const message = rawMessage(error).toLowerCase()
  const code = typeof normalized.code === 'string' ? normalized.code : ''
  const status = typeof normalized.status === 'number' ? normalized.status : 0

  if (
    code === '42P01' ||
    message.includes('does not exist') ||
    message.includes('relation')
  ) {
    return 'La base de datos no está configurada. Ejecuta el SQL de supabase/schema.sql.'
  }
  if (code === '42501' || status === 403 || message.includes('row-level security')) {
    return 'No tienes permisos para esta operación.'
  }
  if (status === 401 || message.includes('jwt')) {
    return 'La sesión ha caducado. Vuelve a iniciar sesión.'
  }

  return rawMessage(error) || 'No se pudieron cargar los datos.'
}
