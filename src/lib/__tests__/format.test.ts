import { describe, expect, it } from 'vitest'
import { formatDayHours, todayKey } from '../format'
import { defaultOpeningHours } from '../types'

describe('formatDayHours', () => {
  it('formats open days', () => {
    expect(formatDayHours({ open: '09:00', close: '22:00', closed: false })).toBe('09:00 – 22:00')
  })

  it('shows closed days as Closed', () => {
    expect(formatDayHours({ open: '09:00', close: '22:00', closed: true })).toBe('Closed')
    expect(formatDayHours(undefined)).toBe('Closed')
  })
})

describe('todayKey', () => {
  it('maps Sunday to sun', () => {
    expect(todayKey(new Date('2026-12-13T12:00:00'))).toBe('sun')
  })
  it('maps Monday to mon', () => {
    expect(todayKey(new Date('2026-12-14T12:00:00'))).toBe('mon')
  })
})

describe('defaultOpeningHours', () => {
  it('defines all seven days', () => {
    const hours = defaultOpeningHours()
    expect(Object.keys(hours).sort()).toEqual(['fri', 'mon', 'sat', 'sun', 'thu', 'tue', 'wed'])
  })
})
