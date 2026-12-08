// GST rate helpers shared by the products list and the add-product form.
// The API returns the rate as a decimal string ("5.00"); operators type "5".
// The server validates the rate again — this check only saves a round trip.

export const GST_RATE_MIN = 0
export const GST_RATE_MAX = 28
export const GST_RATE_MESSAGE = 'GST rate must be between 0 and 28.'

// Digits with an optional sign, one optional decimal point and an optional exponent.
const PLAIN_DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i

/** "5.00" -> "5", "2.50" -> "2.5"; a missing or unreadable rate shows as blank. */
export function formatGstRate(rate: string | undefined): string {
  if (rate === undefined || rate.trim() === '') return ''
  const value = Number(rate)
  return Number.isFinite(value) ? String(value) : ''
}

/**
 * The rate to send for a typed value, or null when the server would refuse it.
 * Mirrors the server rule: a number from 0 to 28 with at most 2 decimal places.
 * The result is canonical ("28.000" -> "28", "05" -> "5", "1e1" -> "10").
 */
export function normaliseGstRate(typed: string): string | null {
  // Number('') is 0, so an empty field must be rejected before parsing.
  if (typed.trim() === '') return null
  // Number() also reads hex, binary and octal literals ("0x10"); a rate is plain decimal.
  if (!PLAIN_DECIMAL.test(typed.trim())) return null
  const value = Number(typed)
  if (!Number.isFinite(value) || value < GST_RATE_MIN || value > GST_RATE_MAX) return null
  if (Number(value.toFixed(2)) !== value) return null
  // `|| 0` turns -0 into 0 so it prints as "0".
  return String(value || 0)
}

/** True when the typed value is the saved rate ("5.0" and "5.00" are the same rate). */
export function sameGstRate(typed: string, saved: string | undefined): boolean {
  const shown = formatGstRate(saved)
  if (typed.trim() === '' || shown === '') return typed.trim() === shown
  return Number(typed) === Number(shown)
}
