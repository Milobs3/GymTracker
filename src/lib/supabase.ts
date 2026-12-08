import { createClient } from '@supabase/supabase-js'
import { detectPasswordSetupFlow } from './auth-links'

const url = import.meta.env.VITE_SUPABASE_URL ?? ''
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''

export const isSupabaseConfigured = url.length > 0 && anonKey.length > 0

/**
 * Se captura antes de crear el cliente: supabase-js procesa la sesión del
 * enlace y borra el hash de la URL, así que después ya no se podría saber si
 * venimos de una invitación o de una recuperación.
 */
export const initialPasswordSetupFlow = detectPasswordSetupFlow()

/**
 * Cliente único de Supabase.
 *
 * La `anon key` es pública por diseño: el aislamiento real entre usuarios
 * depende de las políticas RLS definidas en `supabase/schema.sql`.
 *
 * Si faltan las variables de entorno se usa un cliente inerte para que los
 * módulos puedan importarse sin romper el arranque; la app muestra una
 * pantalla de configuración antes de usarlo.
 */
export const supabase = createClient(
  isSupabaseConfigured ? url : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? anonKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)
