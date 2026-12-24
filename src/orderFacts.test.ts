import { describe, expect, it } from 'vitest'
import { formatMoment, fromPaise, isAboveZero, toPaise } from './orderFacts'

describe('the facts of an order in words', () => {
  it('shows a moment in Indian time, also across midnight', () => {
    expect(formatMoment('2026-12-24T19:40:00Z')).toBe('25 Dec 2026, 1:10 am')
    expect(formatMoment('not a date')).toBe('not a date')
  })

  it('tells an amount from nothing', () => {
    expect(['427.00', '0.01', '0.00', '', undefined].map(isAboveZero)).toEqual([true, true, false, false, false])
  })

  it('reads a typed amount exactly, and nothing that is not one', () => {
    expect(['427', '427.00', '99.5', ' 0.07 ', '0'].map(toPaise)).toEqual([42700, 42700, 9950, 7, 0])
    expect(['', '-1', '1.234', '1,000', 'ten', '.5', '1e3'].map(toPaise)).toEqual(Array(7).fill(null))
  })

  it('writes paise as the server does', () => {
    expect([42700, 9950, 7].map(fromPaise)).toEqual(['427.00', '99.50', '0.07'])
  })
})
