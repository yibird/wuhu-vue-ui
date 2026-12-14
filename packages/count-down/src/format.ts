export const MILLISECONDS_PER_DAY = 86_400_000
export const MILLISECONDS_PER_HOUR = 3_600_000
export const MILLISECONDS_PER_MINUTE = 60_000
export const MILLISECONDS_PER_SECOND = 1_000

/**
 * Formats a remaining millisecond value using `DD`, `HH`, `mm`, `ss` and
 * `SSS` tokens. Unknown characters are kept as-is.
 */
export function formatCountdown(remaining: number, format = 'HH:mm:ss'): string {
  let rest = Math.max(0, Math.floor(Number.isFinite(remaining) ? remaining : 0))
  let days = 0
  let hours = 0
  let minutes = 0
  let seconds = 0

  if (format.includes('DD')) {
    days = Math.floor(rest / MILLISECONDS_PER_DAY)
    rest %= MILLISECONDS_PER_DAY
  }
  if (format.includes('HH')) {
    hours = Math.floor(rest / MILLISECONDS_PER_HOUR)
    rest %= MILLISECONDS_PER_HOUR
  }
  if (format.includes('mm')) {
    minutes = Math.floor(rest / MILLISECONDS_PER_MINUTE)
    rest %= MILLISECONDS_PER_MINUTE
  }
  if (format.includes('ss')) {
    seconds = Math.floor(rest / MILLISECONDS_PER_SECOND)
    rest %= MILLISECONDS_PER_SECOND
  }
  const milliseconds = rest

  const values: Record<string, string> = {
    DD: String(days).padStart(2, '0'),
    HH: String(hours).padStart(2, '0'),
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
    SSS: String(milliseconds).padStart(3, '0'),
  }

  return format.replace(/DD|HH|mm|ss|SSS/g, (token) => values[token] ?? token)
}
