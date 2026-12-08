const weightFormatter = new Intl.NumberFormat('es-ES', {
  maximumFractionDigits: 2,
})

/** Acepta coma o punto decimal. Devuelve null si no es un peso válido. */
export function parseWeight(input: string): number | null {
  const normalized = input.trim().replace(',', '.')
  if (normalized === '') return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 0 || value > 1000) return null
  return Math.round(value * 100) / 100
}

/** Entero >= 0. */
export function parseReps(input: string): number | null {
  const normalized = input.trim()
  if (normalized === '') return null
  if (!/^\d+$/.test(normalized)) return null
  const value = Number(normalized)
  if (!Number.isSafeInteger(value) || value > 1000) return null
  return value
}

/** Altura en centímetros dentro de un rango humano razonable. */
export function parseHeightCm(input: string): number | null {
  const normalized = input.trim().replace(',', '.')
  if (normalized === '') return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value < 80 || value > 260) return null
  return Math.round(value * 10) / 10
}

/** Edad entera opcional entre 10 y 100 años. */
export function parseAge(input: string): number | null {
  const normalized = input.trim()
  if (normalized === '') return null
  if (!/^\d+$/.test(normalized)) return null
  const value = Number(normalized)
  if (!Number.isSafeInteger(value) || value < 10 || value > 100) return null
  return value
}

export function formatKg(value: number): string {
  return weightFormatter.format(value)
}

export function formatVolume(value: number): string {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(value)
}
