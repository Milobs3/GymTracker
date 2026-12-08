import { DumbbellIcon } from './icons'

export function ConfigNotice() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-950 px-6 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime-400/15 text-lime-400">
            <DumbbellIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">Gym Tracker</h1>
            <p className="text-xs text-zinc-500">Falta configurar Supabase</p>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
          <p className="text-sm text-zinc-300">
            Crea un archivo <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-lime-400">.env</code> en la raíz del proyecto con estas variables:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-zinc-950 p-3 text-[11px] leading-relaxed text-zinc-400">
{`VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key`}
          </pre>
          <p className="mt-3 text-sm text-zinc-400">
            Puedes copiar <code className="text-zinc-300">.env.example</code>. Después reinicia el servidor de desarrollo.
          </p>
        </div>

        <p className="mt-4 text-center text-[11px] text-zinc-600">
          La seguridad de los datos se define en RLS. Ejecuta{' '}
          <code className="text-zinc-500">supabase/schema.sql</code> en tu proyecto.
        </p>
      </div>
    </div>
  )
}
