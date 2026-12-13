import { describe, expect, it } from 'vitest'
import { generateTableCode, slugify } from '../slug'

describe('slugify', () => {
  it('converts names to url-safe slugs', () => {
    expect(slugify('Sunset Lounge & Grill')).toBe('sunset-lounge-grill')
    expect(slugify('  Waakye Joint!! ')).toBe('waakye-joint')
  })

  it('falls back to restaurant when input has no usable characters', () => {
    expect(slugify('???')).toBe('restaurant')
    expect(slugify('')).toBe('restaurant')
  })
})

describe('generateTableCode', () => {
  it('produces the T-XXXXXX format', () => {
    const code = generateTableCode()
    expect(code).toMatch(/^T-[A-Z2-9]{6}$/)
  })

  it('uses provided random bytes deterministically', () => {
    const bytes = new Uint8Array([0, 1, 2, 3, 4, 5])
    expect(generateTableCode(bytes)).toBe('T-ABCDEF')
  })

  it('avoids ambiguous characters', () => {
    for (let i = 0; i < 50; i++) {
      expect(generateTableCode()).not.toMatch(/[O0I1]/)
    }
  })
})
