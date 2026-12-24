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
