// GST rate helpers shared by the products list and the add-product form.
// The API returns the rate as a decimal string ("5.00"); operators type "5".
// The server validates the rate again — this check only saves a round trip.

export const GST_RATE_MIN = 0
export const GST_RATE_MAX = 28
export const GST_RATE_MESSAGE = 'GST rate must be between 0 and 28.'

/** "5.00" -> "5", "2.50" -> "2.5"; a missing or unreadable rate shows as blank. */
export function formatGstRate(rate: string | undefined): string {
  if (rate === undefined || rate.trim() === '') return ''
  const value = Number(rate)
  return Number.isFinite(value) ? String(value) : ''
}

export function isValidGstRate(typed: string): boolean {
  // Number('') is 0, so an empty field must be rejected before parsing.
  if (typed.trim() === '') return false
  const value = Number(typed)
  return Number.isFinite(value) && value >= GST_RATE_MIN && value <= GST_RATE_MAX
}

/** True when the typed value is the saved rate ("5.0" and "5.00" are the same rate). */
export function sameGstRate(typed: string, saved: string | undefined): boolean {
  const shown = formatGstRate(saved)
  if (typed.trim() === '' || shown === '') return typed.trim() === shown
  return Number(typed) === Number(shown)
}
