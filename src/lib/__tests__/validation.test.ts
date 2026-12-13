import { describe, expect, it } from 'vitest'
import {
  isOver13,
  validateBirthday,
  validateClaimForm,
  validateEmail,
  validateFullName,
  validatePhone,
} from '../validation'

describe('validateFullName', () => {
  it('accepts reasonable names', () => {
    expect(validateFullName('Ama Mensah').valid).toBe(true)
    expect(validateFullName('  Kwame O. Asante ').valid).toBe(true)
  })
  it('rejects too-short input', () => {
    expect(validateFullName('A').valid).toBe(false)
    expect(validateFullName('   ').valid).toBe(false)
  })
})

describe('validatePhone', () => {
  it('accepts Ghana-style and international numbers', () => {
    expect(validatePhone('0244123456').valid).toBe(true)
    expect(validatePhone('+233 24 412 3456').valid).toBe(true)
    expect(validatePhone('+441234567890').valid).toBe(true)
  })
  it('rejects numbers without enough digits', () => {
    expect(validatePhone('024 12').valid).toBe(false)
    expect(validatePhone('not-a-phone').valid).toBe(false)
  })
  it('rejects more than 15 digits', () => {
    expect(validatePhone('+1234567890123456789').valid).toBe(false)
  })
})

describe('validateEmail', () => {
  it('accepts valid emails', () => {
    expect(validateEmail('customer@example.com').valid).toBe(true)
    expect(validateEmail('First.Last@Sub.Domain.org').valid).toBe(true)
  })
  it('rejects malformed emails', () => {
    expect(validateEmail('no-at-sign').valid).toBe(false)
    expect(validateEmail('two@@ats.com').valid).toBe(false)
    expect(validateEmail('missing@tld').valid).toBe(false)
  })
})

describe('validateBirthday', () => {
  it('accepts birthdays of people older than 13', () => {
    const year = new Date().getFullYear() - 25
    expect(validateBirthday(`${year}-06-15`).valid).toBe(true)
  })
  it('rejects children under 13', () => {
    const year = new Date().getFullYear() - 5
    expect(validateBirthday(`${year}-06-15`).valid).toBe(false)
  })
  it('rejects impossible dates', () => {
    expect(validateBirthday('').valid).toBe(false)
    expect(validateBirthday('not-a-date').valid).toBe(false)
  })
  it('isOver13 agrees with validateBirthday', () => {
    const oldYear = new Date().getFullYear() - 30
    const youngYear = new Date().getFullYear() - 8
    expect(isOver13(`${oldYear}-01-01`)).toBe(true)
    expect(isOver13(`${youngYear}-01-01`)).toBe(false)
  })
})

describe('validateClaimForm', () => {
  const base = {
    fullName: 'Ama Mensah',
    phone: '0244123456',
    email: 'ama@example.com',
    birthday: '1995-04-12',
    termsAccepted: true,
  }

  it('accepts a complete valid form', () => {
    expect(validateClaimForm(base).valid).toBe(true)
  })

  it('requires terms acceptance before anything else', () => {
    const result = validateClaimForm({ ...base, termsAccepted: false, fullName: '' })
    expect(result.valid).toBe(false)
    expect(result.message).toContain('terms')
  })

  it('reports the first invalid field', () => {
    const result = validateClaimForm({ ...base, email: 'broken' })
    expect(result.valid).toBe(false)
    expect(result.message).toContain('email')
  })
})
