import { NavLink } from 'react-router-dom'
import {
  CalendarIcon,
  ClipboardIcon,
  DumbbellIcon,
  HistoryIcon,
} from './icons'

const tabs = [
  { to: '/', label: 'Hoy', icon: DumbbellIcon, end: true },
  { to: '/calendario', label: 'Calendario', icon: CalendarIcon, end: false },
  { to: '/rutinas', label: 'Rutinas', icon: ClipboardIcon, end: false },
  { to: '/historial', label: 'Historial', icon: HistoryIcon, end: false },
]

export function DesktopNav() {
  return (
    <header className="hidden border-b border-zinc-800/80 bg-zinc-950/90 md:block">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3 lg:max-w-7xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-400/15 text-lime-400">
            <DumbbellIcon className="h-5 w-5" />
          </div>
          <span className="text-sm font-bold tracking-tight">Gym Tracker</span>
        </div>
        <nav className="flex items-center gap-1">
          {tabs.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-lime-400/10 text-lime-400'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
