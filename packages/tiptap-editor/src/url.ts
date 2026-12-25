const SAFE_IMAGE_DATA_PATTERN = /^data:image\/(png|jpe?g|gif|webp|avif);/i

export interface SanitizeUrlOptions {
  allowDataPrefix?: string
  allowDataPattern?: RegExp
  allowMailtoTel?: boolean
}

export function sanitizeUrl(value: unknown, options: SanitizeUrlOptions = {}): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed) return null

  let normalized = ''
  for (let index = 0; index < trimmed.length; index += 1) {
    const code = trimmed.charCodeAt(index)
    if (code > 0x1f && code !== 0x7f) normalized += trimmed[index]
  }
  if (!normalized) return null

  if (/^(\/(?!\/)|\.\/|\.\.\/|#)/.test(normalized)) return normalized
  if (/^(https?:|blob:)/i.test(normalized)) return normalized
  if (options.allowMailtoTel && /^(mailto:|tel:)/i.test(normalized)) return normalized
  if (options.allowDataPattern && options.allowDataPattern.test(normalized)) {
    return normalized
  }
  if (
    options.allowDataPrefix &&
    normalized.toLowerCase().startsWith(options.allowDataPrefix.toLowerCase())
  ) {
    return normalized
  }
  return null
}

export function sanitizeImageUrl(value: unknown): string | null {
  return sanitizeUrl(value, { allowDataPattern: SAFE_IMAGE_DATA_PATTERN })
}
