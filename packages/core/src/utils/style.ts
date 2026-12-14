/**
 * Converts a numeric size to pixels while passing strings through unchanged.
 * `undefined`, `null` and empty strings resolve to `undefined` so callers can
 * omit the style entry entirely.
 */
export function toCssUnit(value: string | number | null | undefined) {
  if (value === undefined || value === null || value === '') return
  if (typeof value === 'number') {
    return Number.isFinite(value) ? `${value}px` : undefined
  }
  const trimmed = value.trim()
  if (!trimmed) return
  return /^-?\d+(?:\.\d+)?$/.test(trimmed) ? `${trimmed}px` : value
}

/** Alias kept for components that historically called the helper `toCssSize`. */
export const toCssSize = toCssUnit
