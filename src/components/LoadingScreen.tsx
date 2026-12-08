import { Spinner } from './Spinner'

interface LoadingScreenProps {
  message?: string
}

export function LoadingScreen({ message = 'Cargando…' }: LoadingScreenProps) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-zinc-950 px-6 text-center">
      <Spinner className="h-9 w-9 text-lime-400" />
      <p className="text-sm text-zinc-400">{message}</p>
    </div>
  )
}
