import { describe, expect, it } from 'vitest'
import { formatDate, formatMoment, formatRupees } from './format'

describe('format', () => {
  it('writes amounts in lakhs without touching the paise', () => {
    expect(formatRupees('0.00')).toBe('₹0.00')
    expect(formatRupees('999.10')).toBe('₹999.10')
    expect(formatRupees('1234567.05')).toBe('₹12,34,567.05')
    expect(formatRupees('-100.10')).toBe('−₹100.10')
  })

  it('tells the time in India', () => {
    expect(formatMoment('2026-06-16T20:30:00Z')).toMatch(/17 Jun 2026, 2:00/)
    expect(formatDate('2026-06-16T20:30:00Z')).toBe('17 Jun 2026')
  })
})
