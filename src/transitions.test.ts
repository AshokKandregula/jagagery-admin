import { describe, expect, it } from 'vitest'
import { nextStatuses, STATUS_LABEL, STATUSES } from './transitions'

describe('order status transitions (mirror of the backend state-machine)', () => {
  it('offers pack or cancel from PENDING', () => {
    expect(nextStatuses('PENDING')).toEqual(['PACKED', 'CANCELLED'])
  })

  it('offers ship or cancel from PACKED', () => {
    expect(nextStatuses('PACKED')).toEqual(['SHIPPED', 'CANCELLED'])
  })

  it('offers only deliver from SHIPPED', () => {
    expect(nextStatuses('SHIPPED')).toEqual(['DELIVERED'])
  })

  it('offers nothing from the terminal states', () => {
    expect(nextStatuses('DELIVERED')).toEqual([])
    expect(nextStatuses('CANCELLED')).toEqual([])
  })

  it('never offers a backward move', () => {
    // No target status may loop back to PENDING.
    for (const s of STATUSES) {
      expect(nextStatuses(s)).not.toContain('PENDING')
    }
  })

  it('has a human label for every status', () => {
    for (const s of STATUSES) {
      expect(STATUS_LABEL[s]).toBeTruthy()
    }
  })
})
