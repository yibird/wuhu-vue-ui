import { parseXml } from './xml'

const INLINE_ELEMENT = /^<([\w:.-]+)(?:\s[^>]*)?>[\s\S]*<\/\1>$/
const OPEN_ELEMENT = /^<[^!?/][^>]*>$/

/** Pretty-print XML for display. Returns null when the source is not valid XML. */
export function formatXml(source: string): string | null {
  try {
    const document = parseXml(source)
    let serialized = new XMLSerializer().serializeToString(document)
    serialized = serialized.replace(/>\s*</g, '>\n<').trim()
    const lines = serialized.split('\n')
    const output: string[] = []
    let depth = 0

    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line) continue

      const isClosing = line.startsWith('</')
      const isDeclaration = /^<[!?]/.test(line)
      const isSelfClosing = line.endsWith('/>')
      const isInline = INLINE_ELEMENT.test(line)
      const isOpen = !isDeclaration && !isClosing && !isSelfClosing && OPEN_ELEMENT.test(line)

      if (isClosing) depth = Math.max(0, depth - 1)
      output.push(`${'  '.repeat(depth)}${line}`)
      if (isOpen && !isInline) depth += 1
    }

    return output.join('\n')
  } catch {
    return null
  }
}

/** Collapse extremely long text for safe rendering. */
export function truncateText(
  source: string,
  maxBytes: number,
): { text: string; truncated: boolean } {
  if (maxBytes <= 0 || source.length * 3 <= maxBytes) return { text: source, truncated: false }

  // Single-pass UTF-8 byte count preserving surrogate pairs without allocating
  // intermediate Uint8Array buffers on every binary-search step.
  let bytes = 0
  let index = 0
  const length = source.length

  while (index < length) {
    const code = source.charCodeAt(index)
    let charBytes: number
    let step = 1

    if (code < 0x80) {
      charBytes = 1
    } else if (code < 0x800) {
      charBytes = 2
    } else if (
      code >= 0xd800 &&
      code <= 0xdbff &&
      index + 1 < length &&
      source.charCodeAt(index + 1) >= 0xdc00 &&
      source.charCodeAt(index + 1) <= 0xdfff
    ) {
      charBytes = 4
      step = 2
    } else {
      charBytes = 3
    }

    if (bytes + charBytes > maxBytes) {
      return { text: source.slice(0, index), truncated: true }
    }

    bytes += charBytes
    index += step
  }

  return { text: source, truncated: false }
}
