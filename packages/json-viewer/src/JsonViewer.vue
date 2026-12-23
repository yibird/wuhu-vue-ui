<script setup lang="ts">
import { copyText, toCssUnit, useResize, useTimeoutFn } from '@wuhu-vue-ui/core'
import { Empty } from '@wuhu-vue-ui/empty'
import { vTooltip } from '@wuhu-vue-ui/tooltip'
import { computed, nextTick, onMounted, ref, shallowRef, watch, type CSSProperties } from 'vue'
import { formatJsonValue } from './json'
import {
  buildJsonTree,
  collectInitialCollapsed,
  findSearchMatches,
  flattenJsonTree,
  formatByteSize,
  parsePathBreadcrumbs,
  splitHighlightParts,
  type FlatJsonRow,
  type JsonTreeNode,
  type TextHighlightPart,
} from './tree'
import type {
  JsonViewerEmits,
  JsonViewerExpose,
  JsonViewerNodeEvent,
  JsonViewerProps,
  JsonViewerSlots,
  JsonViewerToolbarSlotProps,
} from './types'
import { useJsonViewerTheme } from './useJsonViewerTheme'

const props = withDefaults(defineProps<JsonViewerProps>(), {
  height: '320px',
  width: '100%',
  theme: 'auto',
  indent: 2,
  expandDepth: 3,
  showToolbar: true,
  showStatusBar: true,
  showLineNumbers: true,
  copyable: true,
  searchable: true,
  showThemeToggle: true,
  sortKeys: false,
  wordWrap: false,
  quotedKeys: true,
  maxStringLength: 160,
  emptyText: '暂无 JSON 数据',
})

const emit = defineEmits<JsonViewerEmits>()
defineSlots<JsonViewerSlots>()

const DEFAULT_ROW_HEIGHT = 28
const VIRTUAL_THRESHOLD = 120
const OVERSCAN = 14

const bodyRef = shallowRef<HTMLElement | null>(null)
const searchInputRef = shallowRef<HTMLInputElement | null>(null)
const rowHeight = ref(DEFAULT_ROW_HEIGHT)

/** Reads the rendered row height so virtual scrolling follows custom font sizes. */
function syncRowHeight() {
  const el = bodyRef.value
  if (!el || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return
  }
  const parsed = Number.parseFloat(window.getComputedStyle(el).lineHeight)
  if (Number.isFinite(parsed) && parsed >= 16) {
    rowHeight.value = parsed
  }
}

onMounted(syncRowHeight)

watch(
  [() => props.styles, () => props.classes],
  () => {
    void nextTick(syncRowHeight)
  },
  { deep: true },
)

const { explicitTheme, resolvedTheme, isDark, setTheme, toggleTheme } = useJsonViewerTheme({
  theme: () => props.theme,
  onUpdateTheme: (next) => emit('update:theme', next),
})

const clampedIndent = computed(() =>
  Number.isFinite(props.indent) ? Math.min(10, Math.max(0, Math.trunc(props.indent))) : 2,
)

const documentData = computed(() => buildJsonTree(props.value, props.sortKeys))

const collapsedPaths = shallowRef<Set<string>>(
  collectInitialCollapsed(documentData.value.root, props.expandDepth),
)
const searchToggledPaths = shallowRef<Map<string, boolean>>(new Map())
const expandedStrings = shallowRef<Set<string>>(new Set())
const selectedPath = ref<string | null>(null)

const searchInput = ref('')
const activeQuery = ref('')
const activeMatchIdx = ref(0)
const copiedKey = ref<string | null>(null)
const liveAnnouncement = ref('')

const searchDebounce = useTimeoutFn(() => {
  activeQuery.value = searchInput.value
}, 100)

const copyResetTimer = useTimeoutFn(() => {
  copiedKey.value = null
}, 1600)

watch(documentData, (doc, prevDoc) => {
  // Keep the user's fold state for paths that survive a data refresh; new
  // containers fall back to the `expandDepth` default.
  const previous = new Set(prevDoc.collapsiblePaths)
  const defaults = collectInitialCollapsed(doc.root, props.expandDepth)
  const nextCollapsed = new Set<string>()
  for (const path of doc.collapsiblePaths) {
    const keep = previous.has(path) ? collapsedPaths.value.has(path) : defaults.has(path)
    if (keep) nextCollapsed.add(path)
  }
  collapsedPaths.value = nextCollapsed

  const nextStrings = new Set<string>()
  for (const path of expandedStrings.value) {
    if (doc.nodeMap.has(path)) nextStrings.add(path)
  }
  expandedStrings.value = nextStrings

  if (selectedPath.value && !doc.nodeMap.has(selectedPath.value)) {
    selectedPath.value = null
  }
})

watch(
  () => props.expandDepth,
  (depth) => {
    collapsedPaths.value = collectInitialCollapsed(documentData.value.root, depth)
    if (searchToggledPaths.value.size > 0) searchToggledPaths.value = new Map()
  },
)

const trimmedQuery = computed(() => activeQuery.value.trim())

const searchIndex = computed(() => {
  if (documentData.value.mode !== 'tree' || !trimmedQuery.value) return undefined
  return findSearchMatches(documentData.value.root, trimmedQuery.value)
})

const flattened = computed(() =>
  flattenJsonTree(
    documentData.value.root,
    collapsedPaths.value,
    searchIndex.value,
    trimmedQuery.value ? searchToggledPaths.value : undefined,
  ),
)

const rows = computed(() => flattened.value.rows)

const rawMatchLineIndices = computed<number[]>(() => {
  if (documentData.value.mode !== 'raw' || !trimmedQuery.value) return []
  const needle = trimmedQuery.value.toLowerCase()
  const indices: number[] = []
  const lines = documentData.value.rawLines
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index]!.toLowerCase().includes(needle)) indices.push(index)
  }
  return indices
})

const rawMatchLineSet = computed(() => new Set(rawMatchLineIndices.value))

const matchIndices = computed(() =>
  documentData.value.mode === 'raw' ? rawMatchLineIndices.value : flattened.value.matchRowIndices,
)

const activeMatchRowIndex = computed(() => {
  const list = matchIndices.value
  if (list.length === 0) return -1
  const clamped = Math.min(Math.max(0, activeMatchIdx.value), list.length - 1)
  return list[clamped] ?? -1
})

watch(
  () => matchIndices.value.length,
  (length) => {
    if (activeMatchIdx.value >= length) activeMatchIdx.value = Math.max(0, length - 1)
  },
)

const isSearchEmpty = computed(() => {
  if (!trimmedQuery.value || documentData.value.mode === 'empty') return false
  if (documentData.value.mode === 'raw') return rawMatchLineIndices.value.length === 0
  return (searchIndex.value?.matchedPaths.size ?? 0) === 0
})

const totalLineCount = computed(() =>
  documentData.value.mode === 'raw' ? documentData.value.rawLines.length : rows.value.length,
)

const lineDigits = computed(() => Math.max(2, String(totalLineCount.value).length))

// Virtual scrolling state
const viewportHeight = ref(0)
const scrollTop = ref(0)

useResize(bodyRef, {
  onResize: ({ height }) => {
    viewportHeight.value = height
    syncRowHeight()
  },
})

const fallbackViewportHeight = computed(() => {
  if (typeof props.height === 'number' && Number.isFinite(props.height) && props.height > 0) {
    return props.height
  }
  if (typeof props.height === 'string') {
    const match = /^\s*(\d+(?:\.\d+)?)\s*px\s*$/i.exec(props.height)
    if (match) return Number.parseFloat(match[1]!)
  }
  return 320
})

const effectiveViewportHeight = computed(() =>
  viewportHeight.value > 0 ? viewportHeight.value : fallbackViewportHeight.value,
)

const isVirtualized = computed(
  () =>
    !props.wordWrap &&
    documentData.value.mode === 'tree' &&
    rows.value.length > VIRTUAL_THRESHOLD &&
    effectiveViewportHeight.value > 0,
)

const virtualRange = computed(() => {
  const total = rows.value.length
  const rh = rowHeight.value
  if (!isVirtualized.value) {
    return { start: 0, end: total, offsetY: 0, totalHeight: total * rh }
  }
  const start = Math.max(0, Math.floor(scrollTop.value / rh) - OVERSCAN)
  const visibleCount = Math.ceil(effectiveViewportHeight.value / rh)
  const end = Math.min(total, start + visibleCount + OVERSCAN * 2)
  return {
    start,
    end,
    offsetY: start * rh,
    totalHeight: total * rh,
  }
})

watch(
  () => documentData.value.mode,
  () => {
    scrollTop.value = 0
    if (bodyRef.value) bodyRef.value.scrollTop = 0
  },
)

watch(
  () => virtualRange.value.totalHeight,
  (totalHeight) => {
    if (scrollTop.value > totalHeight) {
      scrollTop.value = 0
      if (bodyRef.value) bodyRef.value.scrollTop = 0
    }
  },
)

const renderedRows = computed(() => {
  if (!isVirtualized.value) return rows.value
  return rows.value.slice(virtualRange.value.start, virtualRange.value.end)
})

const allExpanded = computed(
  () => documentData.value.collapsiblePaths.length > 0 && collapsedPaths.value.size === 0,
)

const selectedNode = computed<JsonTreeNode | null>(() =>
  selectedPath.value
    ? (documentData.value.nodeMap.get(selectedPath.value) ?? documentData.value.root)
    : documentData.value.root,
)

const breadcrumbs = computed(() => parsePathBreadcrumbs(selectedNode.value?.path ?? '$'))

const selectedTypeLabel = computed(() => {
  const node = selectedNode.value
  if (!node) return ''
  if (node.type === 'array') return `array (${node.childCount})`
  if (node.type === 'object') return `object (${node.childCount})`
  return node.type
})

const sizeLabel = computed(() => formatByteSize(documentData.value.estimatedBytes))

const rootClasses = computed(() => ({
  'is-dark': explicitTheme.value === 'dark',
  'is-light': explicitTheme.value === 'light',
  'is-wrap': props.wordWrap,
  'has-line-numbers': props.showLineNumbers,
}))

const rootStyle = computed<CSSProperties>(() => ({
  width: toCssUnit(props.width),
  height: toCssUnit(props.height),
  '--w-json-viewer-indent-spaces': String(clampedIndent.value),
  '--w-json-viewer-gutter-digits': String(lineDigits.value),
}))

function handleScroll(event: Event) {
  const target = event.target as HTMLElement | null
  if (target) scrollTop.value = target.scrollTop
}

function scrollToRow(rowIndex: number) {
  const container = bodyRef.value
  if (!container || rowIndex < 0) return

  if (isVirtualized.value) {
    const rh = rowHeight.value
    const targetTop = rowIndex * rh
    const targetBottom = targetTop + rh
    const viewTop = container.scrollTop
    const viewBottom = viewTop + container.clientHeight
    if (targetTop < viewTop + rh) {
      container.scrollTop = Math.max(0, targetTop - rh * 2)
    } else if (targetBottom > viewBottom - rh) {
      container.scrollTop = Math.max(0, targetBottom - container.clientHeight + rh * 2)
    }
    scrollTop.value = container.scrollTop
    return
  }

  const rowEl = container.querySelector<HTMLElement>(`[data-row-index="${rowIndex}"]`)
  rowEl?.scrollIntoView?.({ block: 'nearest' })
}

function scrollToPath(path: string) {
  const index = rows.value.findIndex((row) => row.kind === 'node' && row.node.path === path)
  if (index !== -1) scrollToRow(index)
}

function emitNodeSelect(node: JsonTreeNode) {
  selectedPath.value = node.path
  const payload: JsonViewerNodeEvent = {
    path: node.path,
    key: node.key,
    value: node.rawValue,
    type: node.type,
    depth: node.depth,
  }
  emit('select', payload)
}

function togglePath(path: string) {
  const node = documentData.value.nodeMap.get(path)
  if (!node || node.inline || !node.children || node.children.length === 0) return

  if (trimmedQuery.value && searchIndex.value?.forceExpandedPaths.has(path)) {
    const currentExpanded = searchToggledPaths.value.get(path) ?? true
    const nextExpanded = !currentExpanded
    const nextOverrides = new Map(searchToggledPaths.value)
    nextOverrides.set(path, nextExpanded)
    searchToggledPaths.value = nextOverrides
    emit('toggle', { path, expanded: nextExpanded })
    return
  }

  const next = new Set(collapsedPaths.value)
  let expanded: boolean
  if (next.has(path)) {
    next.delete(path)
    expanded = true
  } else {
    next.add(path)
    expanded = false
  }
  collapsedPaths.value = next
  emit('toggle', { path, expanded })
}

function expandAll(depth = Number.POSITIVE_INFINITY) {
  if (searchToggledPaths.value.size > 0) searchToggledPaths.value = new Map()
  if (!Number.isFinite(depth)) {
    collapsedPaths.value = new Set()
    return
  }
  collapsedPaths.value = collectInitialCollapsed(documentData.value.root, depth)
}

function collapseAll(depth = 1) {
  if (searchToggledPaths.value.size > 0) searchToggledPaths.value = new Map()
  collapsedPaths.value = collectInitialCollapsed(documentData.value.root, depth)
}

function selectBreadcrumb(path: string) {
  const node = documentData.value.nodeMap.get(path)
  if (!node) return
  // Ensure ancestors are expanded before scrolling.
  if (collapsedPaths.value.size > 0 || (trimmedQuery.value && searchToggledPaths.value.size > 0)) {
    const next = new Set(collapsedPaths.value)
    let nextOverrides: Map<string, boolean> | null = null
    let parent = node.parentPath
    let changed = false
    while (parent) {
      if (next.delete(parent)) changed = true
      if (trimmedQuery.value && searchToggledPaths.value.has(parent)) {
        nextOverrides ??= new Map(searchToggledPaths.value)
        nextOverrides.delete(parent)
      }
      parent = documentData.value.nodeMap.get(parent)?.parentPath ?? null
    }
    if (changed) collapsedPaths.value = next
    if (nextOverrides) searchToggledPaths.value = nextOverrides
  }
  emitNodeSelect(node)
  void nextTick(() => scrollToPath(path))
}

function toggleStringExpand(path: string) {
  const next = new Set(expandedStrings.value)
  if (next.has(path)) next.delete(path)
  else next.add(path)
  expandedStrings.value = next
}

function isStringTruncated(node: JsonTreeNode): boolean {
  if (node.type !== 'string' || !node.stringValue) return false
  const limit = props.maxStringLength
  return limit > 0 && node.stringValue.length > limit && !expandedStrings.value.has(node.path)
}

function formatDisplayedString(node: JsonTreeNode): string {
  if (node.type !== 'string' || node.stringValue === undefined) return node.displayValue
  if (!isStringTruncated(node)) return node.displayValue
  let end = props.maxStringLength
  const code = node.stringValue.charCodeAt(end - 1)
  if (code >= 0xd800 && code <= 0xdbff) end -= 1
  const sliced = node.stringValue.slice(0, end)
  return `${JSON.stringify(sliced).slice(0, -1)}…"`
}

function highlightText(text: string): TextHighlightPart[] {
  if (!trimmedQuery.value) return [{ text, highlighted: false }]
  return splitHighlightParts(text, trimmedQuery.value)
}

function handleSearchInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  searchInput.value = value
  if (!value.trim()) {
    searchDebounce.stop()
    activeQuery.value = ''
    return
  }
  searchDebounce.start()
}

function clearSearch() {
  searchDebounce.stop()
  searchInput.value = ''
  activeQuery.value = ''
  activeMatchIdx.value = 0
}

function search(query: string) {
  searchDebounce.stop()
  searchInput.value = query
  activeQuery.value = query
}

function jumpToMatch(index: number) {
  const list = matchIndices.value
  if (list.length === 0) return
  const normalized = ((index % list.length) + list.length) % list.length
  activeMatchIdx.value = normalized
  const rowIndex = list[normalized]!
  if (documentData.value.mode === 'tree') {
    const row = rows.value[rowIndex]
    if (row) selectedPath.value = row.node.path
  }
  void nextTick(() => scrollToRow(rowIndex))
}

function nextMatch() {
  jumpToMatch(activeMatchIdx.value + 1)
}

function prevMatch() {
  jumpToMatch(activeMatchIdx.value - 1)
}

function handleSearchKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    if (event.shiftKey) prevMatch()
    else nextMatch()
  } else if (event.key === 'Escape') {
    if (searchInput.value) {
      event.preventDefault()
      clearSearch()
    } else {
      bodyRef.value?.focus()
    }
  }
}

watch(trimmedQuery, (query) => {
  activeMatchIdx.value = 0
  if (searchToggledPaths.value.size > 0) searchToggledPaths.value = new Map()
  if (!query) return
  if (matchIndices.value.length > 0) {
    liveAnnouncement.value = `找到 ${matchIndices.value.length} 处匹配`
    void nextTick(() => scrollToRow(matchIndices.value[0]!))
  } else {
    liveAnnouncement.value = '没有匹配的节点'
  }
})

function markCopied(key: string, announcement: string) {
  copiedKey.value = key
  liveAnnouncement.value = announcement
  copyResetTimer.start()
}

function getFormattedValue(): string {
  return formatJsonValue(props.value, clampedIndent.value)
}

async function copy(path?: string): Promise<boolean> {
  let text: string
  const targetPath = path ?? '$'

  if (!path || path === '$') {
    text = getFormattedValue()
  } else {
    const node = documentData.value.nodeMap.get(path)
    if (!node) return false
    text =
      node.type === 'undefined'
        ? 'undefined'
        : node.type === 'string' && node.stringValue !== undefined
          ? node.stringValue
          : formatJsonValue(node.rawValue, clampedIndent.value)
  }

  try {
    await copyText(text)
    markCopied(path ?? '__all__', path ? `已复制 ${path} 的值` : '已复制完整 JSON')
    emit('copy', { text, path: targetPath })
    return true
  } catch {
    return false
  }
}

async function copyNodePath(path: string): Promise<boolean> {
  try {
    await copyText(path)
    markCopied(`${path}:path`, `已复制路径 ${path}`)
    emit('copy', { text: path, path })
    return true
  } catch {
    return false
  }
}

function handleRowClick(row: FlatJsonRow) {
  emitNodeSelect(row.node)
}

function handleRowKeydown(event: KeyboardEvent) {
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key.toLowerCase() === 'f' &&
    props.showToolbar &&
    props.searchable
  ) {
    event.preventDefault()
    searchInputRef.value?.focus()
    searchInputRef.value?.select()
    return
  }

  if (documentData.value.mode !== 'tree' || rows.value.length === 0) return

  const currentIndex = selectedPath.value
    ? rows.value.findIndex((row) => row.kind === 'node' && row.node.path === selectedPath.value)
    : -1
  const safeIndex = currentIndex === -1 ? 0 : currentIndex
  const currentRow = rows.value[safeIndex]!

  switch (event.key) {
    case 'ArrowDown': {
      event.preventDefault()
      for (let i = safeIndex + 1; i < rows.value.length; i += 1) {
        if (rows.value[i]!.kind === 'node') {
          emitNodeSelect(rows.value[i]!.node)
          scrollToRow(i)
          break
        }
      }
      break
    }
    case 'ArrowUp': {
      event.preventDefault()
      for (let i = safeIndex - 1; i >= 0; i -= 1) {
        if (rows.value[i]!.kind === 'node') {
          emitNodeSelect(rows.value[i]!.node)
          scrollToRow(i)
          break
        }
      }
      break
    }
    case 'ArrowRight': {
      event.preventDefault()
      if (currentRow.collapsible && !currentRow.expanded) {
        togglePath(currentRow.node.path)
      } else if (currentRow.expanded && safeIndex + 1 < rows.value.length) {
        const nextRow = rows.value[safeIndex + 1]!
        if (nextRow.kind === 'node') {
          emitNodeSelect(nextRow.node)
          scrollToRow(safeIndex + 1)
        }
      }
      break
    }
    case 'ArrowLeft': {
      event.preventDefault()
      if (currentRow.collapsible && currentRow.expanded) {
        togglePath(currentRow.node.path)
      } else if (currentRow.node.parentPath) {
        const parent = documentData.value.nodeMap.get(currentRow.node.parentPath)
        if (parent) {
          emitNodeSelect(parent)
          scrollToPath(parent.path)
        }
      }
      break
    }
    case 'Enter':
    case ' ': {
      if (currentRow.collapsible) {
        event.preventDefault()
        togglePath(currentRow.node.path)
      }
      break
    }
    case 'Home': {
      event.preventDefault()
      emitNodeSelect(rows.value[0]!.node)
      scrollToRow(0)
      break
    }
    case 'End': {
      event.preventDefault()
      for (let i = rows.value.length - 1; i >= 0; i -= 1) {
        if (rows.value[i]!.kind === 'node') {
          emitNodeSelect(rows.value[i]!.node)
          scrollToRow(i)
          break
        }
      }
      break
    }
    default:
      break
  }
}

function focus() {
  bodyRef.value?.focus()
}

const toolbarSlotProps = computed<JsonViewerToolbarSlotProps>(() => ({
  theme: resolvedTheme.value,
  query: searchInput.value,
  matchCount: matchIndices.value.length,
  activeMatchIndex: matchIndices.value.length > 0 ? activeMatchIdx.value : -1,
  nodeCount: documentData.value.nodeCount,
  expandAll,
  collapseAll,
  toggleTheme,
  copy: () => copy(),
}))

defineExpose<JsonViewerExpose>({
  expandAll,
  collapseAll,
  togglePath,
  search,
  nextMatch,
  prevMatch,
  copy,
  focus,
  getFormattedValue,
  getValue: getFormattedValue,
  setTheme,
  toggleTheme,
})
</script>

<template>
  <div
    class="w-json-viewer"
    :class="[rootClasses, props.classes?.root]"
    :style="[rootStyle, props.styles?.root]"
    :data-w-json-viewer-theme="resolvedTheme"
  >
    <header
      v-if="showToolbar"
      class="w-json-viewer__toolbar"
      :class="props.classes?.toolbar"
      :style="props.styles?.toolbar"
    >
      <slot name="toolbar" v-bind="toolbarSlotProps">
        <div
          v-if="searchable"
          class="w-json-viewer__search"
          :class="props.classes?.search"
          :style="props.styles?.search"
        >
          <svg
            class="w-json-viewer__search-icon"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="7" cy="7" r="4.75" stroke="currentColor" stroke-width="1.4" />
            <path
              d="m10.75 10.75 3 3"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
            />
          </svg>
          <input
            ref="searchInputRef"
            :value="searchInput"
            type="search"
            class="w-json-viewer__search-input"
            :class="props.classes?.searchInput"
            :style="props.styles?.searchInput"
            placeholder="搜索键或值…"
            aria-label="搜索 JSON 键或值"
            autocomplete="off"
            spellcheck="false"
            @input="handleSearchInput"
            @keydown="handleSearchKeydown"
          />
          <span
            v-if="trimmedQuery"
            class="w-json-viewer__search-count"
            :class="{ 'is-empty': matchIndices.length === 0 }"
          >
            {{ matchIndices.length > 0 ? `${activeMatchIdx + 1}/${matchIndices.length}` : '0/0' }}
          </span>
          <div v-if="matchIndices.length > 1" class="w-json-viewer__search-nav">
            <button
              type="button"
              class="w-json-viewer__tool-btn is-compact"
              v-tooltip="'上一个匹配 (Shift+Enter)'"
              aria-label="上一个匹配"
              @click="prevMatch"
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="m4 10 4-4 4 4"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              class="w-json-viewer__tool-btn is-compact"
              v-tooltip="'下一个匹配 (Enter)'"
              aria-label="下一个匹配"
              @click="nextMatch"
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="m4 6 4 4 4-4"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </div>
          <button
            v-if="searchInput"
            type="button"
            class="w-json-viewer__tool-btn is-compact"
            aria-label="清空搜索"
            @click="clearSearch"
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="m4.5 4.5 7 7m0-7-7 7"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>

        <div
          class="w-json-viewer__actions"
          :class="props.classes?.actions"
          :style="props.styles?.actions"
        >
          <template v-if="documentData.mode === 'tree' && documentData.collapsiblePaths.length > 0">
            <button
              type="button"
              class="w-json-viewer__tool-btn"
              :disabled="allExpanded"
              v-tooltip="'全部展开'"
              aria-label="全部展开"
              @click="expandAll()"
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="m4.5 6 3.5-3.2L11.5 6M4.5 10l3.5 3.2L11.5 10"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              class="w-json-viewer__tool-btn"
              v-tooltip="'全部折叠'"
              aria-label="全部折叠"
              @click="collapseAll(1)"
            >
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="m4.5 3.2 3.5 3.2 3.5-3.2M4.5 12.8 8 9.6l3.5 3.2"
                  stroke="currentColor"
                  stroke-width="1.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          </template>

          <button
            v-if="showThemeToggle"
            type="button"
            class="w-json-viewer__tool-btn"
            v-tooltip="isDark ? '切换为亮色模式' : '切换为暗色模式'"
            :aria-label="isDark ? '切换为亮色模式' : '切换为暗色模式'"
            @click="toggleTheme"
          >
            <svg v-if="isDark" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="8" cy="8" r="3" stroke="currentColor" stroke-width="1.4" />
              <path
                d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.58 3.58l1.06 1.06M11.36 11.36l1.06 1.06M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
              />
            </svg>
            <svg v-else viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M13.2 9.9A5.4 5.4 0 0 1 6.1 2.8a5.5 5.5 0 1 0 7.1 7.1Z"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
            </svg>
          </button>

          <button
            v-if="copyable && documentData.mode !== 'empty'"
            type="button"
            class="w-json-viewer__tool-btn"
            :class="{ 'is-copied': copiedKey === '__all__' }"
            v-tooltip="copiedKey === '__all__' ? '已复制' : '复制 JSON'"
            :aria-label="copiedKey === '__all__' ? '已复制' : '复制 JSON'"
            @click="copy()"
          >
            <svg v-if="copiedKey === '__all__'" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="m3.5 8.5 3 3 6-6.5"
                stroke="currentColor"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <svg v-else viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <rect
                x="5.5"
                y="5.5"
                width="7.5"
                height="8"
                rx="1.5"
                stroke="currentColor"
                stroke-width="1.35"
              />
              <path
                d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4.5A1.5 1.5 0 0 0 3 4v6.5A1.5 1.5 0 0 0 4.5 12h1"
                stroke="currentColor"
                stroke-width="1.35"
              />
            </svg>
          </button>
        </div>
      </slot>
    </header>

    <div
      ref="bodyRef"
      class="w-json-viewer__body"
      :class="props.classes?.body"
      :style="props.styles?.body"
      role="tree"
      tabindex="0"
      aria-label="JSON 数据树"
      @scroll.passive="handleScroll"
      @keydown="handleRowKeydown"
    >
      <div
        v-if="documentData.mode === 'empty'"
        class="w-json-viewer__empty"
        :class="props.classes?.empty"
        :style="props.styles?.empty"
      >
        <slot name="empty">
          <Empty size="sm" :title="emptyText" />
        </slot>
      </div>

      <div
        v-else-if="isSearchEmpty"
        class="w-json-viewer__empty"
        :class="props.classes?.empty"
        :style="props.styles?.empty"
      >
        <Empty size="sm" title="没有匹配的键或值" />
      </div>

      <div v-else-if="documentData.mode === 'raw'" class="w-json-viewer__raw">
        <div
          v-for="(line, lineIndex) in documentData.rawLines"
          :key="lineIndex"
          class="w-json-viewer__row is-raw"
          :class="[
            {
              'is-match': trimmedQuery && rawMatchLineSet.has(lineIndex),
              'is-active-match': activeMatchRowIndex === lineIndex,
            },
            props.classes?.row,
          ]"
          :style="props.styles?.row"
          :data-row-index="lineIndex"
        >
          <span
            v-if="showLineNumbers"
            class="w-json-viewer__gutter"
            :class="props.classes?.gutter"
            :style="props.styles?.gutter"
            aria-hidden="true"
          >
            {{ lineIndex + 1 }}
          </span>
          <span class="w-json-viewer__code">
            <template v-if="!trimmedQuery">{{ line }}</template>
            <template v-else v-for="(part, partIndex) in highlightText(line)" :key="partIndex">
              <mark v-if="part.highlighted" class="w-json-viewer__mark">{{ part.text }}</mark>
              <template v-else>{{ part.text }}</template>
            </template>
            <template v-if="line.length === 0">&#8203;</template>
          </span>
        </div>
      </div>

      <div
        v-else
        class="w-json-viewer__canvas"
        :class="{ 'is-virtual': isVirtualized }"
        :style="isVirtualized ? { height: `${virtualRange.totalHeight}px` } : undefined"
      >
        <div
          class="w-json-viewer__rows"
          :style="
            isVirtualized
              ? { transform: `translate3d(0, ${virtualRange.offsetY}px, 0)` }
              : undefined
          "
        >
          <div
            v-for="row in renderedRows"
            :key="row.id"
            class="w-json-viewer__row"
            :class="[
              {
                'is-selected': row.kind === 'node' && selectedPath === row.node.path,
                'is-match': row.matched,
                'is-active-match': activeMatchRowIndex === row.lineNumber - 1,
                'is-collapsible': row.collapsible,
                'is-close': row.kind === 'close',
              },
              props.classes?.row,
            ]"
            :style="props.styles?.row"
            :role="row.kind === 'node' ? 'treeitem' : 'presentation'"
            :aria-expanded="row.collapsible ? row.expanded : undefined"
            :aria-level="row.kind === 'node' ? row.depth + 1 : undefined"
            :aria-selected="row.kind === 'node' ? selectedPath === row.node.path : undefined"
            :data-row-index="row.lineNumber - 1"
            :data-path="row.node.path"
            @click="handleRowClick(row)"
          >
            <span
              v-if="showLineNumbers"
              class="w-json-viewer__gutter"
              :class="props.classes?.gutter"
              :style="props.styles?.gutter"
              aria-hidden="true"
            >
              {{ row.lineNumber }}
            </span>

            <span
              v-if="row.depth > 0"
              class="w-json-viewer__indent"
              :style="{ '--w-json-viewer-depth': String(row.depth) }"
              aria-hidden="true"
            />

            <button
              v-if="row.collapsible"
              type="button"
              class="w-json-viewer__caret"
              :class="{ 'is-expanded': row.expanded }"
              tabindex="-1"
              :aria-label="row.expanded ? '折叠节点' : '展开节点'"
              @click.stop="togglePath(row.node.path)"
            >
              <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path
                  d="m4.25 2.75 3.5 3.25-3.5 3.25"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
            <span v-else class="w-json-viewer__caret-spacer" aria-hidden="true" />

            <span
              class="w-json-viewer__content"
              :class="props.classes?.content"
              :style="props.styles?.content"
            >
              <template v-if="row.kind === 'close'">
                <span class="w-json-viewer__bracket">{{
                  row.node.type === 'array' ? ']' : '}'
                }}</span>
                <span v-if="row.hasComma" class="w-json-viewer__punct">,</span>
              </template>

              <template v-else>
                <template v-if="row.node.key !== null">
                  <span v-if="row.node.inArray" class="w-json-viewer__index">{{
                    row.node.key
                  }}</span>
                  <span v-else class="w-json-viewer__key">
                    <template v-if="quotedKeys">"</template>
                    <template v-if="!trimmedQuery">{{ String(row.node.key) }}</template>
                    <template
                      v-else
                      v-for="(part, partIndex) in highlightText(String(row.node.key))"
                      :key="partIndex"
                    >
                      <mark v-if="part.highlighted" class="w-json-viewer__mark">{{
                        part.text
                      }}</mark>
                      <template v-else>{{ part.text }}</template>
                    </template>
                    <template v-if="quotedKeys">"</template>
                  </span>
                  <span class="w-json-viewer__punct w-json-viewer__colon">:</span>
                </template>

                <!-- Container node -->
                <template v-if="row.node.type === 'object' || row.node.type === 'array'">
                  <span class="w-json-viewer__bracket">{{
                    row.node.type === 'array' ? '[' : '{'
                  }}</span>

                  <template v-if="row.node.inline && row.node.children">
                    <template v-for="(item, itemIndex) in row.node.children" :key="item.path">
                      <span
                        class="w-json-viewer__value"
                        :class="`w-json-viewer__value--${item.type}`"
                        :data-path="item.path"
                      >
                        <template v-if="!trimmedQuery">{{ item.displayValue }}</template>
                        <template
                          v-else
                          v-for="(part, partIndex) in highlightText(item.displayValue)"
                          :key="partIndex"
                        >
                          <mark v-if="part.highlighted" class="w-json-viewer__mark">{{
                            part.text
                          }}</mark>
                          <template v-else>{{ part.text }}</template>
                        </template>
                      </span>
                      <span
                        v-if="itemIndex < row.node.children.length - 1"
                        class="w-json-viewer__punct w-json-viewer__inline-sep"
                        >,</span
                      >
                    </template>
                    <span class="w-json-viewer__bracket">]</span>
                    <span v-if="row.hasComma" class="w-json-viewer__punct">,</span>
                  </template>

                  <template v-else-if="!row.collapsible">
                    <span class="w-json-viewer__bracket">{{
                      row.node.type === 'array' ? ']' : '}'
                    }}</span>
                    <span v-if="row.hasComma" class="w-json-viewer__punct">,</span>
                  </template>

                  <template v-else-if="!row.expanded">
                    <button
                      type="button"
                      class="w-json-viewer__preview"
                      tabindex="-1"
                      aria-label="展开节点"
                      @click.stop="togglePath(row.node.path)"
                    >
                      ...
                    </button>
                    <span class="w-json-viewer__bracket">{{
                      row.node.type === 'array' ? ']' : '}'
                    }}</span>
                    <span v-if="row.hasComma" class="w-json-viewer__punct">,</span>
                  </template>
                </template>

                <!-- Primitive / leaf node -->
                <template v-else>
                  <span
                    class="w-json-viewer__value"
                    :class="`w-json-viewer__value--${row.node.type}`"
                  >
                    <template v-if="!trimmedQuery">{{ formatDisplayedString(row.node) }}</template>
                    <template
                      v-else
                      v-for="(part, partIndex) in highlightText(formatDisplayedString(row.node))"
                      :key="partIndex"
                    >
                      <mark v-if="part.highlighted" class="w-json-viewer__mark">{{
                        part.text
                      }}</mark>
                      <template v-else>{{ part.text }}</template>
                    </template>
                  </span>
                  <button
                    v-if="
                      row.node.type === 'string' &&
                      row.node.stringValue &&
                      maxStringLength > 0 &&
                      row.node.stringValue.length > maxStringLength
                    "
                    type="button"
                    class="w-json-viewer__more"
                    tabindex="-1"
                    @click.stop="toggleStringExpand(row.node.path)"
                  >
                    {{
                      expandedStrings.has(row.node.path)
                        ? '收起'
                        : `展开 (${row.node.stringValue.length})`
                    }}
                  </button>
                  <a
                    v-if="row.node.isUrl && row.node.stringValue"
                    class="w-json-viewer__link"
                    :href="row.node.stringValue"
                    target="_blank"
                    rel="noopener noreferrer"
                    tabindex="-1"
                    v-tooltip="'新标签页打开链接'"
                    aria-label="新标签页打开链接"
                    @click.stop
                  >
                    <svg viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path
                        d="M5.5 3H3.5A1.5 1.5 0 0 0 2 4.5v6A1.5 1.5 0 0 0 3.5 12h6A1.5 1.5 0 0 0 11 10.5v-2M8 2h4v4M12 2 6.5 7.5"
                        stroke="currentColor"
                        stroke-width="1.3"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  </a>
                  <span v-if="row.hasComma" class="w-json-viewer__punct">,</span>
                </template>
              </template>
            </span>

            <span v-if="copyable && row.kind === 'node'" class="w-json-viewer__row-actions">
              <button
                type="button"
                class="w-json-viewer__row-btn"
                :class="{ 'is-copied': copiedKey === row.node.path }"
                tabindex="-1"
                v-tooltip="copiedKey === row.node.path ? '已复制值' : '复制值'"
                aria-label="复制当前节点值"
                @click.stop="copy(row.node.path)"
              >
                <svg
                  v-if="copiedKey === row.node.path"
                  viewBox="0 0 14 14"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="m3 7.5 2.5 2.5 5.5-5.8"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg v-else viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <rect
                    x="4.8"
                    y="4.8"
                    width="6.7"
                    height="7"
                    rx="1.3"
                    stroke="currentColor"
                    stroke-width="1.25"
                  />
                  <path
                    d="M9.2 4.8V3.5A1.3 1.3 0 0 0 7.9 2.2H3.8A1.3 1.3 0 0 0 2.5 3.5v5.6a1.3 1.3 0 0 0 1.3 1.3h1"
                    stroke="currentColor"
                    stroke-width="1.25"
                  />
                </svg>
              </button>
              <button
                type="button"
                class="w-json-viewer__row-btn"
                :class="{ 'is-copied': copiedKey === `${row.node.path}:path` }"
                tabindex="-1"
                v-tooltip="copiedKey === `${row.node.path}:path` ? '已复制路径' : '复制路径'"
                aria-label="复制当前节点路径"
                @click.stop="copyNodePath(row.node.path)"
              >
                <svg
                  v-if="copiedKey === `${row.node.path}:path`"
                  viewBox="0 0 14 14"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="m3 7.5 2.5 2.5 5.5-5.8"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg v-else viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path
                    d="M4.5 2.5h1.2l-2 9H2.5l2-9Zm4.8 0h1.2l-2 9H7.3l2-9ZM2 5.4h9.5M1.5 8.6h9.5"
                    stroke="currentColor"
                    stroke-width="1.15"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            </span>
          </div>
        </div>
      </div>
    </div>

    <footer
      v-if="showStatusBar && documentData.mode !== 'empty'"
      class="w-json-viewer__status"
      :class="props.classes?.status"
      :style="props.styles?.status"
    >
      <nav
        v-if="documentData.mode === 'tree'"
        class="w-json-viewer__breadcrumbs"
        :class="props.classes?.breadcrumbs"
        :style="props.styles?.breadcrumbs"
        aria-label="JSON 节点路径"
      >
        <template v-for="(crumb, index) in breadcrumbs" :key="crumb.path">
          <span v-if="index > 0" class="w-json-viewer__crumb-sep" aria-hidden="true">›</span>
          <button
            type="button"
            class="w-json-viewer__crumb"
            :class="{ 'is-current': index === breadcrumbs.length - 1 }"
            @click="selectBreadcrumb(crumb.path)"
          >
            {{ crumb.label }}
          </button>
        </template>
      </nav>
      <span v-else class="w-json-viewer__raw-badge">纯文本</span>

      <div class="w-json-viewer__stats" :class="props.classes?.stats" :style="props.styles?.stats">
        <span
          v-if="documentData.mode === 'tree' && selectedTypeLabel"
          class="w-json-viewer__type-pill"
        >
          {{ selectedTypeLabel }}
        </span>
        <span v-if="documentData.mode === 'tree'">{{ documentData.nodeCount }} 节点</span>
        <span v-else>{{ documentData.rawLines.length }} 行</span>
        <span>{{ sizeLabel }}</span>
      </div>
    </footer>

    <span class="w-json-viewer__sr-only" role="status" aria-live="polite">
      {{ liveAnnouncement }}
    </span>
  </div>
</template>
