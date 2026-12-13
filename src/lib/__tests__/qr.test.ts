import { describe, expect, it } from 'vitest'
import { buildQrTarget } from '../qr'

describe('buildQrTarget', () => {
  it('builds the restaurant URL with campaign tracking params', () => {
    const url = buildQrTarget({ slug: 'sunset-lounge', baseUrl: 'https://app.example.com' })
    expect(url).toBe(
      'https://app.example.com/r/sunset-lounge?src=qr&utm_source=qr&utm_medium=restaurant&utm_campaign=sunset-lounge'
    )
  })

  it('builds table-specific URLs identifying the table', () => {
    const url = buildQrTarget({ slug: 'sunset-lounge', tableCode: 'T-A1B2C3', baseUrl: 'https://app.example.com' })
    expect(url).toBe(
      'https://app.example.com/r/sunset-lounge/t/T-A1B2C3?src=qr&utm_source=qr&utm_medium=table&utm_campaign=sunset-lounge'
    )
  })

  it('does not mix two restaurants: slug is always in the path', () => {
    const a = buildQrTarget({ slug: 'restaurant-a', baseUrl: 'https://x.test' })
    const b = buildQrTarget({ slug: 'restaurant-b', baseUrl: 'https://x.test' })
    expect(a).toContain('/r/restaurant-a')
    expect(b).toContain('/r/restaurant-b')
    expect(a).not.toBe(b)
  })

  it('strips trailing slashes from the base URL', () => {
    const url = buildQrTarget({ slug: 'sunset-lounge', baseUrl: 'https://app.example.com/' })
    expect(url.startsWith('https://app.example.com/r/')).toBe(true)
  })
})
