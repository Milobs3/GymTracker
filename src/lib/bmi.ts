export type BmiCategoryKey =
  | 'underweight'
  | 'normal'
  | 'overweight'
  | 'obesity'

export interface BmiCategory {
  key: BmiCategoryKey
  label: string
  /** Rango orientativo en texto. */
  range: string
  /** Clases de color para badges y tarjetas. */
  badgeClass: string
  cardClass: string
  accentClass: string
  barClass: string
  note: string
}

export const BMI_NOTE =
  'El IMC es una referencia general y no tiene en cuenta la composición corporal. No sustituye la valoración de un profesional de la salud.'

const CATEGORIES: Record<BmiCategoryKey, BmiCategory> = {
  underweight: {
    key: 'underweight',
    label: 'Bajo peso',
    range: '< 18,5',
    badgeClass: 'border-sky-400/30 bg-sky-400/15 text-sky-300',
    cardClass: 'border-sky-400/25 bg-sky-400/[0.06]',
    accentClass: 'text-sky-300',
    barClass: 'bg-sky-400',
    note: 'Tu peso está por debajo del rango orientativo. Si quieres ganar peso, prioriza una alimentación suficiente y entrenamiento de fuerza.',
  },
  normal: {
    key: 'normal',
    label: 'Normal',
    range: '18,5 – 24,9',
    badgeClass: 'border-lime-400/30 bg-lime-400/15 text-lime-400',
    cardClass: 'border-lime-400/25 bg-lime-400/[0.06]',
    accentClass: 'text-lime-400',
    barClass: 'bg-lime-400',
    note: 'Tu peso está dentro del rango orientativo. Mantén el hábito de entrenar y ajusta la alimentación según tu objetivo.',
  },
  overweight: {
    key: 'overweight',
    label: 'Sobrepeso',
    range: '25 – 29,9',
    badgeClass: 'border-amber-400/30 bg-amber-400/15 text-amber-300',
    cardClass: 'border-amber-400/25 bg-amber-400/[0.06]',
    accentClass: 'text-amber-300',
    barClass: 'bg-amber-400',
    note: 'Tu peso está por encima del rango orientativo. Progresar en fuerza y cuidar el déficit calórico puede ayudarte si tu objetivo es perder grasa.',
  },
  obesity: {
    key: 'obesity',
    label: 'Obesidad',
    range: '≥ 30',
    badgeClass: 'border-red-400/30 bg-red-400/15 text-red-300',
    cardClass: 'border-red-400/25 bg-red-400/[0.06]',
    accentClass: 'text-red-300',
    barClass: 'bg-red-400',
    note: 'Tu peso está muy por encima del rango orientativo. Empieza con progresiones suaves y, si lo necesitas, busca acompañamiento profesional.',
  },
}

/** IMC con un decimal, o null si los datos no son válidos. */
export function calculateBmi(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined,
): number | null {
  if (
    weightKg == null ||
    heightCm == null ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    weightKg <= 0 ||
    heightCm <= 0
  ) {
    return null
  }
  const heightM = heightCm / 100
  const bmi = weightKg / (heightM * heightM)
  if (!Number.isFinite(bmi) || bmi <= 0) return null
  return Math.round(bmi * 10) / 10
}

export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return CATEGORIES.underweight
  if (bmi < 25) return CATEGORIES.normal
  if (bmi < 30) return CATEGORIES.overweight
  return CATEGORIES.obesity
}

export function formatBmi(value: number): string {
  return new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  }).format(value)
}
