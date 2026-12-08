import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { RestTimerBar } from './RestTimerBar'

export function Layout() {
  return (
    <div className="relative min-h-dvh bg-zinc-950">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-lime-400/[0.04] to-transparent" />
      <main className="relative mx-auto w-full max-w-md px-4 pb-[calc(5.75rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
      <RestTimerBar />
      <BottomNav />
    </div>
  )
}
