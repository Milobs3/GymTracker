import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react'
import { messageForDataError } from '../lib/errors'

export interface QueryState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  refresh: () => void
}

/**
 * Pequeño hook de consulta: ejecuta `load` al montar/cambiar deps y expone
 * `data`, `error`, `loading` y `refresh`. Sin caché global ni React Query.
 */
export function useSupabaseQuery<T>(
  load: () => Promise<T>,
  deps: DependencyList = [],
): QueryState<T> {
  const loadRef = useRef(load)
  loadRef.current = load

  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    loadRef
      .current()
      .then((value) => {
        if (cancelled) return
        setData(value)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(messageForDataError(err))
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // `version` fuerza el refetch; las deps las decide el consumidor.
  }, [...deps, version])

  const refresh = useCallback(() => {
    setVersion((current) => current + 1)
  }, [])

  return { data, error, loading, refresh }
}
