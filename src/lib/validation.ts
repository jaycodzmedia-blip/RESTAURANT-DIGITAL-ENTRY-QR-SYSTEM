export interface ValidationResult {
  valid: boolean
  message: string | null
}

export function validateFullName(value: string): ValidationResult {
  const name = value.trim()
  if (name.length < 2) return { valid: false, message: 'Please enter your full name.' }
  if (name.length > 80) return { valid: false, message: 'Name is too long.' }
  return { valid: true, message: null }
}

export function validatePhone(value: string): ValidationResult {
  const digits = value.replace(/[^0-9]/g, '')
  if (digits.length < 9 || digits.length > 15) {
    return { valid: false, message: 'Please enter a valid phone number.' }
  }
  if (!/^[+0-9][0-9 ()-]{7,19}$/.test(value.trim())) {
    return { valid: false, message: 'Please enter a valid phone number.' }
  }
  return { valid: true, message: null }
}

export function validateEmail(value: string): ValidationResult {
  const email = value.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return { valid: false, message: 'Please enter a valid email address.' }
  }
  return { valid: true, message: null }
}

export function validateBirthday(value: string): ValidationResult {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return { valid: false, message: 'Please enter your birthday.' }
  }
  const birthday = new Date(`${value}T00:00:00`)
  const today = new Date()
  const minDate = new Date(today.getFullYear() - 120, today.getMonth(), today.getDate())
  const maxDate = new Date(today.getFullYear() - 13, today.getMonth(), today.getDate())
  if (Number.isNaN(birthday.getTime()) || birthday > maxDate || birthday < minDate) {
    return { valid: false, message: 'Please enter a valid birthday.' }
  }
  return { valid: true, message: null }
}

export interface ClaimFormData {
  fullName: string
  phone: string
  email: string
  birthday: string
  termsAccepted: boolean
}

export function validateClaimForm(data: ClaimFormData): ValidationResult {
  if (!data.termsAccepted) {
    return { valid: false, message: 'Please accept the terms to continue.' }
  }
  const checks = [
    validateFullName(data.fullName),
    validatePhone(data.phone),
    validateEmail(data.email),
    validateBirthday(data.birthday),
  ]
  return checks.find((result) => !result.valid) ?? { valid: true, message: null }
}

export function isOver13(birthday: string): boolean {
  const parsed = new Date(`${birthday}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return false
  const maxDate = new Date()
  maxDate.setFullYear(maxDate.getFullYear() - 13)
  return parsed <= maxDate
}
