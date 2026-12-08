import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'md' | 'sm' | 'icon'

const variantClasses: Record<Variant, string> = {
  primary:
    'bg-lime-400 text-zinc-950 hover:bg-lime-300 active:bg-lime-500 disabled:bg-zinc-800 disabled:text-zinc-500',
  secondary:
    'bg-zinc-800 text-zinc-100 hover:bg-zinc-700 active:bg-zinc-600',
  ghost: 'bg-transparent text-zinc-300 hover:bg-zinc-800/70',
  danger:
    'border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20',
}

const sizeClasses: Record<Size, string> = {
  md: 'min-h-12 px-4 text-sm',
  sm: 'min-h-10 px-3 text-xs',
  icon: 'h-11 w-11 p-0',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors select-none disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    />
  )
}
