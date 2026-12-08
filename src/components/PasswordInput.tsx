import { useState, type ChangeEvent } from 'react'

interface PasswordInputProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete: string
  placeholder?: string
  disabled?: boolean
}

const inputClass =
  'h-12 w-full rounded-xl border border-zinc-700/70 bg-zinc-800/70 px-3.5 text-base text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-lime-400/70 focus:ring-2 focus:ring-lime-400/20 disabled:opacity-60'

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  placeholder,
  disabled = false,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false)

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange(event.target.value)
  }

  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[11px] font-semibold tracking-wide text-zinc-500 uppercase"
      >
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          disabled={disabled}
          onChange={handleChange}
          placeholder={placeholder}
          className={`${inputClass} pr-20`}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-1 my-auto flex h-9 items-center rounded-lg px-3 text-xs font-semibold text-zinc-400 hover:bg-zinc-700/40 hover:text-zinc-200"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
    </div>
  )
}
