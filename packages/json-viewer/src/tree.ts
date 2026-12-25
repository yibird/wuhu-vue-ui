import type { JsonViewerNodeType } from './types'

export interface JsonTreeNode {
  /** Stable JSONPath identifier, e.g. `$`, `$.meta.stars`, `$.items[0]`. */
  path: string
  /** Parent JSONPath, or `null` for the root node. */
  parentPath: string | null
  /** Property key or array index (`null` for root). */
  key: string | number | null
  /** Whether this node is an element inside an array. */
  inArray: boolean
  /** Depth from root (`0` for root). */
  depth: number
  /** Classified value type. */
  type: JsonViewerNodeType
  /** Original runtime value. */
  rawValue: unknown
  /** Formatted primitive display text (quotes included for strings). */
  displayValue: string
  /** Unquoted raw string value when `type === 'string'`. */
  stringValue?: string
  /** Whether the string value is an http(s) URL. */
  isUrl?: boolean
  /** Child nodes for `object` / `array`. */
  children?: JsonTreeNode[]
  /** Number of direct keys or items for container nodes. */
  childCount: number
  /** Whether a short primitive array should render inline on a single row. */
  inline?: boolean
  /** Lowercased search haystack for fast substring search. */
  searchKey: string
  searchValue: string
}

export interface ParsedJsonDocument {
  /** `'empty'` when undefined/blank, `'raw'` for invalid JSON strings, `'tree'` otherwise. */
  mode: 'empty' | 'raw' | 'tree'
  root: JsonTreeNode | null
  /** Lookup map from JSONPath to node for O(1) path copy & breadcrumb jump. */
  nodeMap: Map<string, JsonTreeNode>
  /** All collapsible container paths in traversal order. */
  collapsiblePaths: string[]
  /** Total count of JSON nodes in the document. */
  nodeCount: number
  /** Estimated serialized UTF-8 size in bytes (computed during tree walk). */
  estimatedBytes: number
  /** Raw lines when `mode === 'raw'`. */
  rawLines: string[]
}

export interface FlatJsonRow {
  /** Unique stable key for `v-for`. */
  id: string
  /** 1-based display line number. */
  lineNumber: number
  /** Backing tree node. */
  node: JsonTreeNode
  /** `'node'` for leaf or opening container line; `'close'` for closing `}` / `]` line. */
  kind: 'node' | 'close'
  /** Nesting depth (controls indentation & guide rails). */
  depth: number
  /** Whether this row renders a trailing comma. */
  hasComma: boolean
  /** Whether this container row is currently expanded (`false` for leaves & closing lines). */
  expanded: boolean
  /** Whether this container has children and can be folded. */
  collapsible: boolean
  /** Whether this row matched the active search query. */
  matched: boolean
}

export interface TextHighlightPart {
  text: string
  highlighted: boolean
}

const MAX_TREE_DEPTH = 100
const INLINE_ARRAY_MAX_ITEMS = 6
const INLINE_ARRAY_MAX_CHARS = 76
const INLINE_ITEM_MAX_CHARS = 36
const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const URL_PATTERN = /^https?:\/\/\S+$/i

function isInlinePrimitiveArray(children: JsonTreeNode[]): boolean {
  if (children.length === 0 || children.length > INLINE_ARRAY_MAX_ITEMS) return false
  let totalLength = 2
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!
    if (child.type === 'object' || child.type === 'array') return false
    if (child.isUrl) return false
    if (child.stringValue && child.stringValue.includes('\n')) return false
    if (child.displayValue.length > INLINE_ITEM_MAX_CHARS) return false
    totalLength += child.displayValue.length + (index > 0 ? 2 : 0)
    if (totalLength > INLINE_ARRAY_MAX_CHARS) return false
  }
  return true
}

/** Builds a readable JSONPath segment for a child property or array index. */
export function buildChildPath(parentPath: string, key: string | number, inArray: boolean): string {
  if (inArray) return `${parentPath}[${key}]`
  const name = String(key)
  if (IDENTIFIER_PATTERN.test(name)) return `${parentPath}.${name}`
  return `${parentPath}[${JSON.stringify(name)}]`
}

/** Splits a JSONPath into interactive breadcrumb segments. */
export function parsePathBreadcrumbs(path: string): { label: string; path: string }[] {
  if (!path || path === '$') return [{ label: '$', path: '$' }]

  const segments: { label: string; path: string }[] = [{ label: '$', path: '$' }]
  let cursor = path.startsWith('$') ? 1 : 0

  while (cursor < path.length) {
    if (path[cursor] === '.') {
      const start = cursor + 1
      let end = start
      while (end < path.length && path[end] !== '.' && path[end] !== '[') end += 1
      const key = path.slice(start, end)
      segments.push({ label: key, path: path.slice(0, end) })
      cursor = end
      continue
    }

    if (path[cursor] === '[') {
      const start = cursor
      cursor += 1
      if (path[cursor] === '"') {
        cursor += 1
        while (cursor < path.length) {
          if (path[cursor] === '\\') {
            cursor += 2
            continue
          }
          if (path[cursor] === '"') {
            cursor += 1
            break
          }
          cursor += 1
        }
        if (path[cursor] === ']') cursor += 1
        const token = path.slice(start + 1, cursor - 1)
        let label = token
        try {
          label = String(JSON.parse(token))
        } catch {
          // Keep raw token if malformed.
        }
        segments.push({ label, path: path.slice(0, cursor) })
      } else {
        const close = path.indexOf(']', cursor)
        const end = close === -1 ? path.length : close + 1
        const indexText = path.slice(cursor, close === -1 ? path.length : close)
        segments.push({ label: `[${indexText}]`, path: path.slice(0, end) })
        cursor = end
      }
      continue
    }

    break
  }

  return segments
}

function normalizeJsonTarget(input: unknown): {
  mode: 'empty' | 'raw' | 'tree'
  target: unknown
  rawText?: string
} {
  if (input === undefined) return { mode: 'empty', target: undefined }

  if (typeof input === 'string') {
    if (!input.trim()) return { mode: 'empty', target: undefined }
    try {
      return { mode: 'tree', target: JSON.parse(input) }
    } catch {
      return { mode: 'raw', target: input, rawText: input }
    }
  }

  return { mode: 'tree', target: input }
}

/**
 * Parses any JS value or JSON string into an immutable indexed tree.
 * Only true ancestor cycles become `circular`; shared sibling references
 * remain intact.
 */
export function buildJsonTree(input: unknown, sortKeys = false): ParsedJsonDocument {
  const normalized = normalizeJsonTarget(input)
  const nodeMap = new Map<string, JsonTreeNode>()
  const collapsiblePaths: string[] = []

  if (normalized.mode === 'empty') {
    return {
      mode: 'empty',
      root: null,
      nodeMap,
      collapsiblePaths,
      nodeCount: 0,
      estimatedBytes: 0,
      rawLines: [],
    }
  }

  if (normalized.mode === 'raw') {
    const rawText = normalized.rawText ?? ''
    const rawLines = rawText.replace(/\r\n?/g, '\n').split('\n')
    return {
      mode: 'raw',
      root: null,
      nodeMap,
      collapsiblePaths,
      nodeCount: 0,
      estimatedBytes: estimateUtf8Bytes(rawText),
      rawLines,
    }
  }

  let nodeCount = 0
  let estimatedBytes = 0
  const ancestors = new Set<object>()

  function visit(
    raw: unknown,
    key: string | number | null,
    inArray: boolean,
    parentPath: string | null,
    depth: number,
  ): JsonTreeNode {
    const path = parentPath === null ? '$' : buildChildPath(parentPath, key ?? '', inArray)
    const searchKey = key === null || inArray ? '' : String(key).toLowerCase()
    nodeCount += 1
    if (key !== null && !inArray) {
      // `"key":` overhead
      estimatedBytes += estimateUtf8Bytes(JSON.stringify(String(key))) + 1
    }

    if (raw === null) {
      estimatedBytes += 4
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'null',
        rawValue: null,
        displayValue: 'null',
        childCount: 0,
        searchKey,
        searchValue: 'null',
      }
      nodeMap.set(path, node)
      return node
    }

    if (raw === undefined) {
      // JSON serializes `undefined` array items as `null`.
      estimatedBytes += 4
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'undefined',
        rawValue: undefined,
        displayValue: 'undefined',
        childCount: 0,
        searchKey,
        searchValue: 'undefined',
      }
      nodeMap.set(path, node)
      return node
    }

    if (typeof raw === 'bigint') {
      const text = raw.toString()
      const displayValue = JSON.stringify(text)
      estimatedBytes += displayValue.length
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'string',
        rawValue: text,
        displayValue,
        stringValue: text,
        childCount: 0,
        searchKey,
        searchValue: text.toLowerCase(),
      }
      nodeMap.set(path, node)
      return node
    }

    if (typeof raw === 'string') {
      const displayValue = JSON.stringify(raw)
      estimatedBytes += estimateUtf8Bytes(displayValue)
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'string',
        rawValue: raw,
        displayValue,
        stringValue: raw,
        isUrl: URL_PATTERN.test(raw),
        childCount: 0,
        searchKey,
        searchValue: raw.toLowerCase(),
      }
      nodeMap.set(path, node)
      return node
    }

    if (typeof raw === 'number') {
      const displayValue = Number.isFinite(raw) ? String(raw) : 'null'
      estimatedBytes += displayValue.length
      const type: JsonViewerNodeType = Number.isFinite(raw) ? 'number' : 'null'
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type,
        rawValue: raw,
        displayValue,
        childCount: 0,
        searchKey,
        searchValue: displayValue,
      }
      nodeMap.set(path, node)
      return node
    }

    if (typeof raw === 'boolean') {
      const displayValue = raw ? 'true' : 'false'
      estimatedBytes += displayValue.length
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'boolean',
        rawValue: raw,
        displayValue,
        childCount: 0,
        searchKey,
        searchValue: displayValue,
      }
      nodeMap.set(path, node)
      return node
    }

    if (raw instanceof Date) {
      const iso = Number.isNaN(raw.getTime()) ? 'null' : raw.toISOString()
      const isValid = iso !== 'null'
      const displayValue = isValid ? JSON.stringify(iso) : 'null'
      estimatedBytes += displayValue.length
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: isValid ? 'string' : 'null',
        rawValue: isValid ? iso : null,
        displayValue,
        stringValue: isValid ? iso : undefined,
        childCount: 0,
        searchKey,
        searchValue: iso.toLowerCase(),
      }
      nodeMap.set(path, node)
      return node
    }

    if (typeof raw !== 'object') {
      const text = String(raw)
      const displayValue = JSON.stringify(text)
      estimatedBytes += estimateUtf8Bytes(displayValue)
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'string',
        rawValue: text,
        displayValue,
        stringValue: text,
        childCount: 0,
        searchKey,
        searchValue: text.toLowerCase(),
      }
      nodeMap.set(path, node)
      return node
    }

    const isCircular = ancestors.has(raw)
    if (isCircular || depth >= MAX_TREE_DEPTH) {
      const marker = isCircular ? '[Circular]' : '[Max Depth]'
      const displayValue = JSON.stringify(marker)
      estimatedBytes += displayValue.length
      const node: JsonTreeNode = {
        path,
        parentPath,
        key,
        inArray,
        depth,
        type: 'circular',
        rawValue: marker,
        displayValue,
        childCount: 0,
        searchKey,
        searchValue: marker.toLowerCase(),
      }
      nodeMap.set(path, node)
      return node
    }

    ancestors.add(raw)
    const isArray = Array.isArray(raw)
    const children: JsonTreeNode[] = []

    if (isArray) {
      for (let index = 0; index < raw.length; index += 1) {
        children.push(visit(raw[index], index, true, path, depth + 1))
      }
    } else {
      const record = raw as Record<string, unknown>
      const keys = Object.keys(record)
      if (sortKeys) keys.sort((a, b) => a.localeCompare(b))
      for (const propKey of keys) {
        const propValue = record[propKey]
        if (
          propValue === undefined ||
          typeof propValue === 'function' ||
          typeof propValue === 'symbol'
        ) {
          continue
        }
        children.push(visit(propValue, propKey, false, path, depth + 1))
      }
    }

    ancestors.delete(raw)

    const type = isArray ? 'array' : 'object'
    const inline = isArray && isInlinePrimitiveArray(children)
    estimatedBytes += 2 + Math.max(0, children.length - 1)
    const node: JsonTreeNode = {
      path,
      parentPath,
      key,
      inArray,
      depth,
      type,
      rawValue: raw,
      displayValue: '',
      children,
      childCount: children.length,
      inline: inline || undefined,
      searchKey,
      searchValue: '',
    }

    nodeMap.set(path, node)
    if (children.length > 0 && !inline) collapsiblePaths.push(path)
    return node
  }

  const root = visit(normalized.target, null, false, null, 0)
  return {
    mode: 'tree',
    root,
    nodeMap,
    collapsiblePaths,
    nodeCount,
    estimatedBytes,
    rawLines: [],
  }
}

/** Collects container paths that should start collapsed for a given `expandDepth`. */
export function collectInitialCollapsed(
  root: JsonTreeNode | null,
  expandDepth: number,
): Set<string> {
  const collapsed = new Set<string>()
  if (!root || !Number.isFinite(expandDepth)) return collapsed
  const limit = Math.max(0, Math.floor(expandDepth))

  function walk(node: JsonTreeNode) {
    if (!node.children || node.children.length === 0 || node.inline) return
    if (node.depth >= limit) {
      collapsed.add(node.path)
      return
    }
    for (const child of node.children) walk(child)
  }

  walk(root)
  return collapsed
}

export interface SearchIndexResult {
  matchedPaths: Set<string>
  forceExpandedPaths: Set<string>
}

/** Finds matching nodes and collects ancestor paths that must expand to reveal them. */
export function findSearchMatches(root: JsonTreeNode | null, rawQuery: string): SearchIndexResult {
  const matchedPaths = new Set<string>()
  const forceExpandedPaths = new Set<string>()
  const query = rawQuery.trim().toLowerCase()
  if (!root || !query) return { matchedPaths, forceExpandedPaths }

  function walk(node: JsonTreeNode): boolean {
    let selfMatched =
      (node.searchKey.length > 0 && node.searchKey.includes(query)) ||
      (node.searchValue.length > 0 && node.searchValue.includes(query))

    if (node.inline && node.children) {
      if (!selfMatched) {
        for (const child of node.children) {
          if (child.searchValue.length > 0 && child.searchValue.includes(query)) {
            selfMatched = true
            break
          }
        }
      }
      if (selfMatched) matchedPaths.add(node.path)
      return selfMatched
    }

    if (selfMatched) matchedPaths.add(node.path)

    let descendantMatched = false
    if (node.children) {
      for (const child of node.children) {
        if (walk(child)) descendantMatched = true
      }
      if (descendantMatched) forceExpandedPaths.add(node.path)
    }

    return selfMatched || descendantMatched
  }

  walk(root)
  return { matchedPaths, forceExpandedPaths }
}

/**
 * Flattens only visible (expanded) branches into display lines in O(visible rows).
 * Collapsed subtrees are skipped in O(1), keeping large payloads fast.
 */
export function flattenJsonTree(
  root: JsonTreeNode | null,
  collapsedPaths: Set<string>,
  search?: SearchIndexResult,
  searchOverrides?: ReadonlyMap<string, boolean>,
): { rows: FlatJsonRow[]; matchRowIndices: number[] } {
  const rows: FlatJsonRow[] = []
  const matchRowIndices: number[] = []
  if (!root) return { rows, matchRowIndices }

  const matchedPaths = search?.matchedPaths
  const forceExpanded = search?.forceExpandedPaths

  function pushNode(node: JsonTreeNode, hasComma: boolean) {
    const collapsible = Boolean(node.children && node.children.length > 0 && !node.inline)
    const override = searchOverrides?.get(node.path)
    const isForcedOpen = forceExpanded?.has(node.path) ?? false
    const expanded =
      collapsible &&
      (override !== undefined ? override : isForcedOpen || !collapsedPaths.has(node.path))
    const matched = matchedPaths?.has(node.path) ?? false
    const rowIndex = rows.length

    rows.push({
      id: `${node.path}:node`,
      lineNumber: rowIndex + 1,
      node,
      kind: 'node',
      depth: node.depth,
      hasComma: expanded ? false : hasComma,
      expanded,
      collapsible,
      matched,
    })

    if (matched) matchRowIndices.push(rowIndex)

    if (expanded && node.children) {
      const last = node.children.length - 1
      for (let index = 0; index <= last; index += 1) {
        pushNode(node.children[index]!, index < last)
      }

      rows.push({
        id: `${node.path}:close`,
        lineNumber: rows.length + 1,
        node,
        kind: 'close',
        depth: node.depth,
        hasComma,
        expanded: false,
        collapsible: false,
        matched: false,
      })
    }
  }

  pushNode(root, false)
  return { rows, matchRowIndices }
}

/** Splits `text` into plain / highlighted slices for safe template rendering (no `v-html`). */
export function splitHighlightParts(text: string, query: string): TextHighlightPart[] {
  const trimmed = query.trim()
  if (!trimmed || !text) return [{ text, highlighted: false }]

  const lowerText = text.toLowerCase()
  const lowerQuery = trimmed.toLowerCase()
  const queryLen = lowerQuery.length
  const parts: TextHighlightPart[] = []
  let cursor = 0
  let matchIndex = lowerText.indexOf(lowerQuery, cursor)

  if (matchIndex === -1) return [{ text, highlighted: false }]

  while (matchIndex !== -1) {
    if (matchIndex > cursor) {
      parts.push({ text: text.slice(cursor, matchIndex), highlighted: false })
    }
    parts.push({ text: text.slice(matchIndex, matchIndex + queryLen), highlighted: true })
    cursor = matchIndex + queryLen
    matchIndex = lowerText.indexOf(lowerQuery, cursor)
  }

  if (cursor < text.length) {
    parts.push({ text: text.slice(cursor), highlighted: false })
  }

  return parts
}

function estimateUtf8Bytes(text: string): number {
  let bytes = 0
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (code < 0x80) bytes += 1
    else if (code < 0x800) bytes += 2
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4
      index += 1
    } else {
      bytes += 3
    }
  }
  return bytes
}

/** Formats a byte count into a compact human-readable label (e.g. `1.4 KB`). */
export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
