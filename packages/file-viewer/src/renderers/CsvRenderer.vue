<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { defaultCapabilities } from '../core/capabilities'
import { parseCsv } from '../core/csv'
import { escapeHtml, formatBytes } from '../core/format'
import { printHtml } from '../core/print'
import { formatFileViewerMessage } from '../i18n'
import type { FileViewerRendererProps } from '../types'
import { useTextSource } from './useTextSource'

const NUMERIC_RE = /^\s*-?[\d,.]+%?\s*$/

const props = defineProps<FileViewerRendererProps>()

const emit = defineEmits<{
  ready: [
    payload: {
      pageCount: number
      capabilities: { zoom: boolean; rotate: boolean; paged: boolean; print: boolean }
    },
  ]
  error: [error: Error]
}>()

const rowLimitOverride = ref<number | null>(null)
const limit = computed(() => rowLimitOverride.value ?? props.options.csv?.maxRows ?? 5000)
const maxBytes = computed(() => props.options.csv?.maxBytes ?? 8 * 1024 * 1024)
const {
  text: raw,
  truncated: sizeTruncated,
  loaded,
  load,
  loadFull,
} = useTextSource(props, {
  maxBytes: () => maxBytes.value,
  errorMessage: () => props.messages.renderers.csv.readError,
  onReady: () =>
    emit('ready', {
      pageCount: 0,
      capabilities: defaultCapabilities(props.kind),
    }),
  onError: (error) => emit('error', error),
})

const delimiter = computed(() => {
  if (props.options.csv?.delimiter) return props.options.csv.delimiter
  return props.source.extension === 'tsv' ? '\t' : undefined
})

const maxColumns = computed(() => Math.max(1, props.options.csv?.maxColumns ?? 200))

let cachedSource = ''
let cachedDelimiter: string | undefined
let cachedDetectedDelimiter = ''
let cachedRows: string[][] = []
let cachedOffset = 0
let cachedTruncated = false

const table = computed(() => {
  const source = raw.value
  const configuredDelimiter = delimiter.value
  const targetRows = Math.max(0, limit.value)

  if (source !== cachedSource || configuredDelimiter !== cachedDelimiter) {
    cachedSource = source
    cachedDelimiter = configuredDelimiter
    cachedDetectedDelimiter = ''
    cachedRows = []
    cachedOffset = 0
    cachedTruncated = source.length > 0
  }

  if (cachedTruncated && cachedRows.length < targetRows) {
    const chunk = parseCsv(source, {
      delimiter: cachedOffset > 0 ? cachedDetectedDelimiter : configuredDelimiter,
      startOffset: cachedOffset,
      maxRows: targetRows - cachedRows.length,
    })
    cachedDetectedDelimiter = chunk.delimiter
    if (chunk.rows.length > 0) cachedRows.push(...chunk.rows)
    cachedOffset = chunk.nextOffset ?? source.length
    cachedTruncated = chunk.truncated
  }

  const cols = maxColumns.value
  const rows = cachedRows
    .slice(0, targetRows)
    .map((row) => (row.length > cols ? row.slice(0, cols) : row))
  let columnCount = 0
  for (const row of rows) {
    if (row.length > columnCount) columnCount = row.length
  }
  const firstRow = rows[0] ?? []
  const header = Array.from({ length: columnCount }, (_, index) => firstRow[index] ?? '')
  const body = rows.slice(1).map((row) =>
    Array.from({ length: columnCount }, (_, index) => {
      const text = row[index] ?? ''
      return { text, numeric: text !== '' && NUMERIC_RE.test(text) }
    }),
  )
  return {
    truncated: cachedTruncated || cachedRows.length > targetRows,
    rows,
    header,
    body,
  }
})

const rowsLabel = computed(() =>
  formatFileViewerMessage(props.messages.renderers.csv.rows, {
    count: table.value.body.length,
  }),
)
const sizeNotice = computed(() =>
  sizeTruncated.value
    ? formatFileViewerMessage(props.messages.viewer.truncatedHint, {
        size: formatBytes(maxBytes.value, props.locale) ?? '',
      })
    : '',
)

function showMore() {
  rowLimitOverride.value = limit.value + 1000
}

function print(): boolean {
  const rowsHtml = table.value.rows
    .map(
      (row, index) =>
        `<tr>${row
          .map((cell) =>
            index === 0 ? `<th>${escapeHtml(cell)}</th>` : `<td>${escapeHtml(cell)}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('')
  return printHtml(props.source.name, `<table>${rowsHtml}</table>`)
}

defineExpose({ print })

onMounted(load)
</script>

<template>
  <div class="w-file-viewer__csv">
    <div class="w-file-viewer__renderer-toolbar">
      <span class="w-file-viewer__renderer-label">{{ rowsLabel }}</span>
      <span class="w-file-viewer__badge">{{ source.extension.toUpperCase() }}</span>
    </div>

    <div v-if="sizeNotice" class="w-file-viewer__notice">
      <div>
        <strong>{{ messages.viewer.truncated }}</strong>
        <span>{{ sizeNotice }}</span>
      </div>
      <button type="button" class="w-file-viewer__link-button" @click="loadFull">
        {{ messages.viewer.loadFull }}
      </button>
    </div>

    <div v-if="loaded && table.rows.length === 0" class="w-file-viewer__placeholder is-compact">
      <p>{{ messages.renderers.csv.empty }}</p>
    </div>
    <div v-else class="w-file-viewer__table-wrap w-file-viewer__scroll">
      <table class="w-file-viewer__csv-table">
        <thead>
          <tr>
            <th class="w-file-viewer__row-number">#</th>
            <th v-for="(cell, index) in table.header" :key="index">{{ cell }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, rowIndex) in table.body" :key="rowIndex">
            <td class="w-file-viewer__row-number">{{ rowIndex + 2 }}</td>
            <td
              v-for="(cell, columnIndex) in row"
              :key="columnIndex"
              :class="{ 'is-number': cell.numeric }"
            >
              {{ cell.text }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="table.truncated && !sizeTruncated" class="w-file-viewer__load-more">
      <button type="button" class="w-file-viewer__button" @click="showMore">
        {{ messages.renderers.csv.loadMore }}
      </button>
    </div>
  </div>
</template>
