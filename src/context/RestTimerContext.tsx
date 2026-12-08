import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useToast } from './ToastContext'

interface RestTimerContextValue {
  isRunning: boolean
  remaining: number
  total: number
  label: string | null
  startRest: (seconds: number, label?: string) => void
  addTime: (seconds: number) => void
  skip: () => void
}

const RestTimerContext = createContext<RestTimerContextValue | null>(null)

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast()
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [total, setTotal] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [label, setLabel] = useState<string | null>(null)

  const audioRef = useRef<AudioContext | null>(null)
  const finishedRef = useRef(false)

  const ensureAudio = useCallback((): AudioContext | null => {
    if (!audioRef.current) {
      try {
        audioRef.current = new AudioContext()
      } catch {
        return null
      }
    }
    if (audioRef.current.state === 'suspended') {
      void audioRef.current.resume()
    }
    return audioRef.current
  }, [])

  const beep = useCallback(() => {
    const context = ensureAudio()
    if (!context) return
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = 880
    gain.gain.setValueAtTime(0.001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.2, context.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.45)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + 0.45)
  }, [ensureAudio])

  const finish = useCallback(() => {
    setEndsAt(null)
    setRemaining(0)
    if ('vibrate' in navigator) {
      navigator.vibrate([200, 100, 200])
    }
    beep()
    toast('¡Descanso terminado!', 'success')
  }, [beep, toast])

  useEffect(() => {
    // Desbloquea el audio con el primer toque (requisito de iOS/Safari).
    const unlock = () => {
      ensureAudio()
      window.removeEventListener('pointerdown', unlock)
    }
    window.addEventListener('pointerdown', unlock)
    return () => window.removeEventListener('pointerdown', unlock)
  }, [ensureAudio])

  useEffect(() => {
    if (endsAt == null) return
    finishedRef.current = false

    const tick = () => {
      const diff = endsAt - Date.now()
      if (diff <= 0) {
        if (!finishedRef.current) {
          finishedRef.current = true
          finish()
        }
        return
      }
      setRemaining(Math.ceil(diff / 1000))
    }

    tick()
    const interval = window.setInterval(tick, 250)
    return () => window.clearInterval(interval)
  }, [endsAt, finish])

  const startRest = useCallback(
    (seconds: number, labelText?: string) => {
      ensureAudio()
      finishedRef.current = false
      setTotal(seconds)
      setRemaining(seconds)
      setLabel(labelText ?? null)
      setEndsAt(Date.now() + seconds * 1000)
    },
    [ensureAudio],
  )

  const addTime = useCallback(
    (seconds: number) => {
      if (endsAt == null) return
      const next = Math.max(Date.now() + 1000, endsAt + seconds * 1000)
      setEndsAt(next)
      setTotal((current) => Math.max(1, current + seconds))
    },
    [endsAt],
  )

  const skip = useCallback(() => {
    finishedRef.current = true
    setEndsAt(null)
    setRemaining(0)
    setLabel(null)
  }, [])

  return (
    <RestTimerContext.Provider
      value={{
        isRunning: endsAt != null,
        remaining,
        total,
        label,
        startRest,
        addTime,
        skip,
      }}
    >
      {children}
    </RestTimerContext.Provider>
  )
}

export function useRestTimer(): RestTimerContextValue {
  const context = useContext(RestTimerContext)
  if (!context) {
    throw new Error('useRestTimer debe usarse dentro de RestTimerProvider')
  }
  return context
}
