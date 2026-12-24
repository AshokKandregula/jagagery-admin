// How the console words the facts of an order. Pure: no network, no clock.

/** A moment in Indian time, wherever this browser is. */
export function formatMoment(moment: string): string {
  const date = new Date(moment)
  if (Number.isNaN(date.getTime())) return moment
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(date)
}

/** Whether an amount such as '427.00' is more than nothing. */
export const isAboveZero = (amount: string | undefined): boolean => /[1-9]/.test(amount ?? '')

/** Rupees typed by staff as whole paise, or null if they are not an amount such as 100 or 99.50. */
export function toPaise(rupees: string): number | null {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(rupees.trim())
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null
}

/** Whole paise as the server writes an amount: 9950 is '99.50'. */
export const fromPaise = (paise: number): string => (
  `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`
)
