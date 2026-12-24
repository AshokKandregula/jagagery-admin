// Amounts and times as staff read them, the same on every page.

/** '1234567.05' as '₹12,34,567.05'. Only the text changes, never the amount. */
export function formatRupees(amount: string): string {
  const sign = amount.startsWith('-') ? '−' : ''
  const [rupees, paise = '00'] = amount.replace('-', '').split('.')
  const grouped = rupees.replace(/\B(?=(\d\d)*\d{3}$)/g, ',')
  return `${sign}₹${grouped}.${paise}`
}

/** A moment in Indian time, whatever the computer is set to. */
export function formatMoment(at: string): string {
  return new Date(at).toLocaleString('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  })
}

/** The day of a moment, in India. */
export function formatDate(at: string): string {
  return new Date(at).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
}
