export interface CsvParseOptions {
  delimiter?: string
  maxRows?: number
  /** Character offset in the source (after BOM / `sep=` handling) to resume parsing from. */
  startOffset?: number
}

export interface CsvParseResult {
  rows: string[][]
  delimiter: string
  truncated: boolean
  /** Character offset where parsing stopped when truncated. */
  nextOffset?: number
}

const CANDIDATES = [',', '\t', ';', '|']

export function detectCsvDelimiter(source: string): string {
  const lines: string[] = []
  let start = 0
  const length = source.length

  while (start < length && lines.length < 12) {
    let end = source.indexOf('\n', start)
    if (end === -1) end = length
    const lineEnd = end > start && source.charCodeAt(end - 1) === 13 ? end - 1 : end
    const line = source.slice(start, lineEnd)
    if (line.trim().length > 0) lines.push(line)
    start = end + 1
  }

  if (lines.length === 0) return ','

  const firstLine = lines[0] ?? ''
  const declared = /^sep=(.)\s*$/i.exec(firstLine)
  if (declared) return declared[1] ?? ','

  const scores = new Map<string, number>()
  for (const delimiter of CANDIDATES) {
    let score = 0
    for (const line of lines) {
      let count = 0
      let quoted = false
      for (let index = 0; index < line.length; index += 1) {
        const character = line[index]
        if (character === '"') {
          if (quoted && line[index + 1] === '"') index += 1
          else quoted = !quoted
        } else if (character === delimiter && !quoted) {
          count += 1
        }
      }
      if (count > 0) score += count
    }
    scores.set(delimiter, score)
  }

  let best = ','
  let bestScore = -1
  for (const [delimiter, score] of scores) {
    if (score > bestScore) {
      best = delimiter
      bestScore = score
    }
  }
  return bestScore > 0 ? best : ','
}

export function parseCsv(source: string, options: CsvParseOptions = {}): CsvParseResult {
  const startOffset = options.startOffset ?? 0
  let offsetShift = 0
  let text = source
  if (startOffset === 0 && text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1)
    offsetShift += 1
  }
  let delimiter = options.delimiter ?? ''

  if (!delimiter) {
    delimiter = detectCsvDelimiter(text)
    if (startOffset === 0) {
      const declared = /^sep=(.)\r?\n/i.exec(text)
      if (declared) {
        text = text.slice(declared[0].length)
        offsetShift += declared[0].length
      }
    }
  }

  const maxRows = options.maxRows ?? Number.POSITIVE_INFINITY
  if (maxRows <= 0) {
    return {
      rows: [],
      delimiter,
      truncated: startOffset < source.length,
      nextOffset: startOffset,
    }
  }
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let truncated = false
  let nextOffset = text.length

  const finishRow = (): boolean => {
    row.push(cell)
    rows.push(row)
    row = []
    cell = ''
    return rows.length < maxRows
  }

  for (let index = startOffset; index < text.length; index += 1) {
    const character = text[index]

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        cell += character
      }
      continue
    }

    if (character === '"' && cell.length === 0) {
      quoted = true
      continue
    }

    if (character === delimiter) {
      row.push(cell)
      cell = ''
      continue
    }

    if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      if (!finishRow()) {
        nextOffset = index + 1
        truncated = nextOffset < text.length
        break
      }
      continue
    }

    cell += character
  }

  if (!truncated && (cell.length > 0 || row.length > 0)) {
    row.push(cell)
    rows.push(row)
    nextOffset = text.length
  }

  return { rows, delimiter, truncated, nextOffset: nextOffset + offsetShift }
}
