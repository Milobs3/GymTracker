import { BMI_NOTE, bmiCategory, calculateBmi, formatBmi } from '../lib/bmi'
import { formatKg } from '../lib/numbers'
import { PencilIcon } from './icons'

interface BmiCardProps {
  weightKg?: number
  heightCm?: number
  age?: number
  goal?: string
  onEdit?: () => void
  compact?: boolean
}

export function BmiCard({
  weightKg,
  heightCm,
  age,
  goal,
  onEdit,
  compact = false,
}: BmiCardProps) {
  const bmi = calculateBmi(weightKg, heightCm)

  if (bmi == null) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/60 p-4">
        <p className="text-sm font-semibold">Perfil corporal sin completar</p>
        <p className="mt-1 text-xs text-zinc-500">
          Añade tu peso y estatura para calcular tu IMC.
        </p>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="mt-3 text-xs font-semibold text-lime-400"
          >
            Completar datos
          </button>
        )}
      </div>
    )
  }

  const category = bmiCategory(bmi)
  const position = Math.min(100, Math.max(0, ((bmi - 12) / 28) * 100))

  return (
    <div className={`rounded-2xl border p-4 ${category.cardClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
            Perfil corporal
          </p>
          <p className="mt-1 flex items-end gap-2">
            <span className={`text-3xl font-bold tabular-nums ${category.accentClass}`}>
              {formatBmi(bmi)}
            </span>
            <span className="pb-1 text-xs font-medium text-zinc-400">IMC</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${category.badgeClass}`}
          >
            {category.label}
          </span>
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-100"
              aria-label="Editar perfil corporal"
            >
              <PencilIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-3">
        <div className="relative h-2 overflow-hidden rounded-full bg-zinc-800">
          <div className="absolute inset-y-0 left-0 w-[23%] bg-sky-400/40" />
          <div className="absolute inset-y-0 left-[23%] w-[23%] bg-lime-400/50" />
          <div className="absolute inset-y-0 left-[46%] w-[18%] bg-amber-400/50" />
          <div className="absolute inset-y-0 left-[64%] w-[36%] bg-red-400/40" />
          <div
            className={`absolute top-1/2 h-4 w-1 -translate-y-1/2 rounded-full ring-2 ring-zinc-950 ${category.barClass}`}
            style={{ left: `calc(${position}% - 2px)` }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] text-zinc-600 tabular-nums">
          <span>Bajo</span>
          <span>Normal</span>
          <span>Sobrepeso</span>
          <span>Obesidad</span>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400 tabular-nums">
        <span>
          <span className="text-zinc-500">Peso </span>
          {weightKg != null ? `${formatKg(weightKg)} kg` : '—'}
        </span>
        <span>
          <span className="text-zinc-500">Altura </span>
          {heightCm != null ? `${formatKg(heightCm)} cm` : '—'}
        </span>
        {age != null && (
          <span>
            <span className="text-zinc-500">Edad </span>
            {age} años
          </span>
        )}
        {goal && (
          <span className="text-zinc-300">
            <span className="text-zinc-500">Objetivo </span>
            {goal}
          </span>
        )}
      </div>

      {!compact && (
        <>
          <p className="mt-3 text-xs leading-relaxed text-zinc-400">
            {category.note}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-zinc-600">
            {BMI_NOTE}
          </p>
        </>
      )}
    </div>
  )
}
