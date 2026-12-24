import { describe, expect, it } from 'vitest'
import { formatMoment, isAboveZero } from './orderFacts'

describe('the facts of an order in words', () => {
  it('shows a moment in Indian time, also across midnight', () => {
    expect(formatMoment('2026-12-24T19:40:00Z')).toBe('25 Dec 2026, 1:10 am')
    expect(formatMoment('not a date')).toBe('not a date')
  })

  it('tells an amount from nothing', () => {
    expect(['427.00', '0.01', '0.00', '', undefined].map(isAboveZero)).toEqual([true, true, false, false, false])
  })
})
