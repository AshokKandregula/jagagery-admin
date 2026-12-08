import { describe, expect, it } from 'vitest'
import { GST_RATE_MESSAGE, formatGstRate, normaliseGstRate, sameGstRate } from './gstRate'

describe('gstRate', () => {
  it('formats API rates without trailing zeros', () => {
    expect(formatGstRate('5.00')).toBe('5')
    expect(formatGstRate('12.00')).toBe('12')
    expect(formatGstRate('2.50')).toBe('2.5')
    expect(formatGstRate('0.00')).toBe('0')
    expect(formatGstRate(undefined)).toBe('')
  })

  it.each([
    ['0', '0'], ['5', '5'], ['2.5', '2.5'], ['2.50', '2.5'], ['28', '28'], ['28.00', '28'],
    ['28.000', '28'], ['1e1', '10'], ['05', '5'], ['-0', '0'], [' 12 ', '12'], ['0.01', '0.01'],
    ['.5', '0.5'], ['5.', '5'], ['+5', '5'], ['2E1', '20'],
  ])('normalises "%s" to "%s"', (typed, expected) => {
    expect(normaliseGstRate(typed)).toBe(expected)
  })

  it.each([
    '', ' ', '\t', 'abc', '-0.01', '28.01', '40', 'Infinity', 'NaN', '5.555', '0.001', '1 2',
    '0x10', '0b11', '0o7', '1.2.3', '5%', '.', 'e1',
  ])('rejects "%s"', (typed) => {
    expect(normaliseGstRate(typed)).toBeNull()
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
