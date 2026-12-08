export interface PasswordRequirement {
  id: 'length' | 'uppercase' | 'number' | 'special'
  label: string
  test: (password: string) => boolean
}

/** Reglas de contraseña segura que se exigen en registro y cambio de clave. */
export const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
  {
    id: 'length',
    label: 'Al menos 8 caracteres',
    test: (password) => password.length >= 8,
  },
  {
    id: 'uppercase',
    label: 'Una letra mayúscula (A-Z)',
    test: (password) => /[A-Z]/.test(password),
  },
  {
    id: 'number',
    label: 'Un número (0-9)',
    test: (password) => /[0-9]/.test(password),
  },
  {
    id: 'special',
    label: 'Un carácter especial (!@#$%^&*._-)',
    test: (password) => /[^A-Za-z0-9\s]/.test(password),
  },
]

export type PasswordCheck = PasswordRequirement & { met: boolean }

export function evaluatePassword(password: string): PasswordCheck[] {
  return PASSWORD_REQUIREMENTS.map((requirement) => ({
    ...requirement,
    met: requirement.test(password),
  }))
}

export function isStrongPassword(password: string): boolean {
  return PASSWORD_REQUIREMENTS.every((requirement) => requirement.test(password))
}
