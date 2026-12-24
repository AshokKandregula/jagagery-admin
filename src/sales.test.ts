import { describe, expect, it } from 'vitest'
import { barLabel, barWidths, countLine, dayRange, formatGivenBack, formatMoment, formatRupees, salesQueryOf } from './sales'

describe('sales', () => {
  it('writes amounts in lakhs without touching the paise', () => {
    expect(formatRupees('0.00')).toBe('₹0.00')
    expect(formatRupees('999.10')).toBe('₹999.10')
    expect(formatRupees('1234567.05')).toBe('₹12,34,567.05')
    expect(formatRupees('-100.10')).toBe('−₹100.10')
  })

  it('writes money given back below zero, and none as zero', () => {
    expect(formatGivenBack({ orders: 1, amount: '100.00' })).toBe('−₹100.00')
    expect(formatGivenBack({ orders: 0, amount: '0.00' })).toBe('₹0.00')
  })

  it('says what is counted behind a number', () => {
    expect(countLine('UPI', 1, 1, '10.00')).toBe('1 order, ₹10.00')
    expect(countLine('TOTAL', 3, 3, '10.00')).toBe('3 orders and refunds, ₹10.00')
    expect(countLine('CUSTOMERS', 700, 500, '10.00'))
      .toBe('700 orders from these customers, ₹10.00. The newest 500 are shown.')
  })

  it('tells the time in India', () => {
    expect(formatMoment('2026-06-16T20:30:00Z')).toMatch(/17 Jun 2026, 2:00/)
  })

  it('makes the widest bar the best one, and none for zero or less', () => {
    expect(barWidths(['50.00', '200.00', '0.00', '-10.00'])).toEqual([25, 100, 0, 0])
    expect(barWidths(['0.00', '-1.00'])).toEqual([0, 0])
  })

  it('names a bar by its day, its week or its month', () => {
    const week = { first_day: '2026-06-29', last_day: '2026-07-05' }

    expect(barLabel({ first_day: '2026-06-17', last_day: '2026-06-17' }, 'day')).toBe('17 Jun')
    expect(barLabel(week, 'week')).toBe('29 Jun to 5 Jul')
    expect(barLabel({ first_day: '2026-06-01', last_day: '2026-06-30' }, 'month')).toBe('Jun 2026')
  })

  it('writes one day once and a range with its year', () => {
    expect(dayRange('2026-06-17', '2026-06-17')).toBe('17 Jun 2026')
    expect(dayRange('2026-06-15', '2026-06-17')).toBe('15 Jun 2026 to 17 Jun 2026')
  })

  it('reads the question from the address and falls back to today', () => {
    const of = (search: string) => salesQueryOf(new URLSearchParams(search))

    expect(of('')).toEqual({ period: 'today' })
    expect(of('period=nonsense&group=year')).toEqual({ period: 'today' })
    expect(of('period=week&group=day')).toEqual({ period: 'week', group: 'day' })
    expect(of('period=custom&first=2026-06-01&last=2026-06-02')).toEqual({
      period: 'custom', first_day: '2026-06-01', last_day: '2026-06-02',
    })
  })

  it('has no question while a chosen date is missing', () => {
    expect(salesQueryOf(new URLSearchParams('period=custom&first=2026-06-01'))).toBeNull()
  })
})
