# Gym Tracker

PWA mobile-first para gestionar rutinas de gimnasio y registrar peso/reps por serie. La interfaz es dark-only y está pensada para usarse con una mano en el gimnasio.

Los datos se guardan en **Supabase (PostgreSQL + Auth)**: cada cuenta ve únicamente sus propios entrenamientos.

## Stack

- React 19 + Vite 8 + TypeScript
- Tailwind CSS v4
- Supabase (`@supabase/supabase-js`) para datos y autenticación
- React Router 7
- `vite-plugin-pwa` (Workbox) + manifest propio

## Configuración de Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Abre el **SQL Editor** y ejecuta el contenido completo de [`supabase/schema.sql`](supabase/schema.sql). Crea las tablas, índices, políticas RLS y permisos.
3. En **Project Settings → API** copia la *Project URL* y la *anon/publishable key*.
4. Copia `.env.example` a `.env` y rellena los valores:

```bash
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key
```

5. Instala y arranca:

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`.

> `.env` está ignorado por git. La `anon key` es pública por diseño; la seguridad real la aplican las políticas RLS del esquema. Nunca uses la `service_role` en el cliente.

### Auth con confirmación por email

El flujo funciona con la confirmación de email activada o desactivada:

- **Activada** (por defecto en Supabase): al registrarte verás un aviso para revisar el correo. Confirma el enlace y después inicia sesión.
- **Desactivada** (Authentication → Providers → Email): el registro inicia sesión automáticamente.

Para que el enlace del correo vuelva correctamente a la app, configura en **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:5173` en desarrollo (o la URL real en producción).
- **Redirect URLs**: añade `http://localhost:5173/**` y tu URL de producción.

El registro ya envía `emailRedirectTo` con el origen actual de la app. Si abres el correo en otro dispositivo, el enlace no podrá volver a `localhost`: usa la URL desplegada o confirma desde el mismo ordenador.

### Contraseñas seguras e invitaciones

- Al registrarte o cambiar la contraseña se exigen **8 caracteres como mínimo**, una **mayúscula**, un **número** y un **carácter especial**. La lista de requisitos se actualiza en tiempo real y el botón permanece deshabilitado hasta cumplirlos y repetir la contraseña.
- Los enlaces con `type=invite` o `type=recovery` (o el evento `PASSWORD_RECOVERY`) abren una vista obligatoria **Crear contraseña** que bloquea el resto de la app hasta guardarla con `supabase.auth.updateUser`.
- Tras guardarla se limpian los tokens de la URL y el flujo no vuelve a aparecer al recargar.
- En el login hay un enlace **¿Olvidaste tu contraseña?** que envía el correo de recuperación con `resetPasswordForEmail`.

## Scripts

| Script | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Typecheck + build de producción (genera service worker en `dist/`) |
| `npm run preview` | Sirve el build de producción |
| `npm run icons` | Regenera los PNG de la PWA desde el diseño del script |

## Uso

- **Entrenar**: elige el día; al abrir un ejercicio verás tu última sesión como referencia. Rellena peso (`inputMode="decimal"`, acepta coma) y reps, y pulsa el check. Al completar una serie arranca el temporizador de descanso flotante (+15 s / −15 s / omitir) con el descanso configurado para ese ejercicio. **Autocompletar** copia los valores de la sesión anterior. **Finalizar** cierra la sesión y la guarda en el historial.
- **Rutinas**: crea, edita, duplica o elimina días. Puedes añadir ejercicios existentes o crear nuevos, y ajustar series objetivo, reps objetivo y descanso (presets de 60/90/120/150 s).
- **Historial**: sesiones agrupadas por fecha, récord personal (peso máximo, desempata por reps) por ejercicio, perfil con **Cerrar sesión** y exportación/importación completa en JSON.

## Cómo funciona

### Primer inicio de sesión

Si la cuenta no tiene ejercicios ni rutinas, se inserta automáticamente la rutina base de 4 días (Push A, Pull A, Push B, Pull B) con 19 ejercicios. El seed solo se ejecuta cuando **ambas** tablas están vacías para ese usuario.

### Sesiones y series

- La sesión del día se crea en la primera serie completada.
- Una sesión está activa mientras `finished_at` sea `null`; **Finalizar** guarda ese timestamp. La fecha se deriva de `started_at`.
- Las sesiones que quedaron abiertas en días anteriores se cierran automáticamente al arrancar.
- El nombre del ejercicio se obtiene de `exercises` mediante la FK de `set_logs`; no se duplica en cada serie.
- Al borrar una rutina se desvinculan antes sus sesiones (`routine_day_id = null`), porque la FK no tiene `ON DELETE SET NULL`.

### Errores y carga

- Todas las vistas muestran spinner mientras cargan y mensajes claros con **Reintentar** si falla la red.
- Al guardar una serie, el check muestra un spinner. Si no hay conexión, la serie no se marca, se conservan los valores escritos y no arranca el temporizador.

### Copias de seguridad

- Exporta un JSON con las 4 tablas del usuario (sin `user_id`).
- Importa backups v2 (UUIDs) o v1 (la versión anterior con Dexie e IDs numéricos). Al importar se remapean todos los IDs y se reemplazan los datos actuales.
- La importación son varias peticiones HTTP, no una transacción única; si falla a mitad puedes reintentarla.

## PWA

- Manifest en `public/manifest.json` con iconos 192/512 y `apple-touch-icon`.
- El service worker se genera únicamente en producción: ejecuta `npm run build && npm run preview` y usa "Instalar aplicación" en el navegador.
- El shell se cachea para abrir la app sin conexión, pero **los datos requieren internet** (no se cachean respuestas de Supabase).

## Estructura

```
src/
  db/          consultas a Supabase, mappers y seed inicial
  lib/         cliente Supabase, errores, fechas, números y backup JSON
  context/     autenticación, temporizador de descanso y toasts
  hooks/       consulta genérica y sesión de entrenamiento
  components/  UI reutilizable (nav, sheet, acordeón, inputs de serie…)
  pages/       Auth, Entrenar, Rutinas, editor de rutina e Historial
supabase/
  schema.sql   tablas, índices, RLS y permisos
public/        manifest.json + iconos
scripts/       generador de iconos sin dependencias nativas
```

## Seguridad

- RLS activado en `exercises`, `routine_days`, `workout_sessions` y `set_logs`.
- Política `auth.uid() = user_id` para select/insert/update/delete.
- `user_id` usa `default auth.uid()`: el cliente no lo envía en los inserts normales.
- El rol `anon` no tiene permisos sobre las tablas; solo `authenticated`.
