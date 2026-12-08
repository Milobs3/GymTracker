import { Spinner } from './Spinner'

interface InlineLoadingProps {
  message?: string
}

export function InlineLoading({ message = 'Cargando…' }: InlineLoadingProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
      <Spinner className="h-6 w-6 text-lime-400" />
      <p className="text-sm text-zinc-500">{message}</p>
    </div>
  )
}
