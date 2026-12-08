import { evaluatePassword } from '../lib/password'
import { CheckIcon, XIcon } from './icons'

interface PasswordChecklistProps {
  password: string
  className?: string
}

export function PasswordChecklist({
  password,
  className = '',
}: PasswordChecklistProps) {
  const checks = evaluatePassword(password)

  return (
    <ul
      className={`grid gap-1.5 ${className}`}
      aria-live="polite"
      aria-label="Requisitos de la contraseña"
    >
      {checks.map((check) => (
        <li
          key={check.id}
          className={`flex items-center gap-2 text-xs transition-colors ${
            check.met ? 'text-lime-400' : 'text-zinc-500'
          }`}
        >
          {check.met ? (
            <CheckIcon className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <XIcon className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{check.label}</span>
          <span className="sr-only">
            {check.met ? '(cumplido)' : '(pendiente)'}
          </span>
        </li>
      ))}
    </ul>
  )
}
