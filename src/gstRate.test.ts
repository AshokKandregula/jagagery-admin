import { describe, expect, it } from 'vitest'
import { GST_RATE_MESSAGE, formatGstRate, isValidGstRate, sameGstRate } from './gstRate'

describe('gstRate', () => {
  it('formats API rates without trailing zeros', () => {
    expect(formatGstRate('5.00')).toBe('5')
    expect(formatGstRate('12.00')).toBe('12')
    expect(formatGstRate('2.50')).toBe('2.5')
    expect(formatGstRate('0.00')).toBe('0')
    expect(formatGstRate(undefined)).toBe('')
  })

  it.each(['0', '5', '2.5', '28', '28.00'])('accepts %s', (value) => {
    expect(isValidGstRate(value)).toBe(true)
  })

  it.each(['', ' ', 'abc', '-0.01', '28.01', '40', 'Infinity', 'NaN'])('rejects "%s"', (value) => {
    expect(isValidGstRate(value)).toBe(false)
  })

  it('compares a typed value with the saved rate by number', () => {
    expect(sameGstRate('5', '5.00')).toBe(true)
    expect(sameGstRate('5.0', '5.00')).toBe(true)
    expect(sameGstRate('12', '5.00')).toBe(false)
    expect(sameGstRate('', '5.00')).toBe(false)
    expect(sameGstRate('', undefined)).toBe(true)
  })

  it('exposes the exact validation copy', () => {
    expect(GST_RATE_MESSAGE).toBe('GST rate must be between 0 and 28.')
  })
})
