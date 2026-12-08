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

export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800/80 bg-zinc-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-lime-400'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`
            }
          >
            <Icon className="h-6 w-6" />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
