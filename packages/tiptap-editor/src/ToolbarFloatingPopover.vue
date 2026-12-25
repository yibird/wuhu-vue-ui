<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import ToolbarIcon from './ToolbarIcon.vue'
import { computeFloatingPosition, type FloatingPosition } from './floating'
import { TIPTAP_FONT_FAMILIES } from './fonts'
import type { TiptapEditorLabels } from './types'

type FloatingKind = 'block' | 'font' | 'size' | 'color' | 'highlight' | 'table' | 'emoji'

const props = defineProps<{
  kind: FloatingKind
  anchor: HTMLElement | null
  scopedTheme?: 'dark' | 'light'
  labels: TiptapEditorLabels
  currentBlock: string
  currentFontFamily: string
  currentFontSize: string
  color: string
  highlightColor: string
  highlightActive: boolean
}>()

const emit = defineEmits<{
  'select-block': [value: string]
  'select-font': [value: string]
  'select-size': [value: string]
  'select-color': [value: string]
  'input-color': [value: string]
  'select-highlight': [value: string]
  'insert-table': [rows: number, cols: number]
  'insert-emoji': [emoji: string]
}>()

const TEXT_COLORS = [
  '#0f172a',
  '#475569',
  '#64748b',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0d9488',
  '#0284c7',
  '#2563eb',
  '#5a54f9',
  '#7c3aed',
  '#c026d3',
  '#e11d48',
] as const

const HIGHLIGHT_COLORS = [
  '#fef08a',
  '#fde68a',
  '#fed7aa',
  '#fecaca',
  '#fbcfe8',
  '#e9d5ff',
  '#ddd6fe',
  '#bfdbfe',
  '#bae6fd',
  '#a7f3d0',
  '#bbf7d0',
  '#e2e8f0',
] as const

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '32px', '36px'] as const

const BLOCK_OPTIONS = [
  { value: 'paragraph', label: 'paragraph', previewClass: 'is-paragraph' },
  { value: '1', label: 'heading1', previewClass: 'is-h1' },
  { value: '2', label: 'heading2', previewClass: 'is-h2' },
  { value: '3', label: 'heading3', previewClass: 'is-h3' },
] as const

const TABLE_PICKER_ROWS = 8
const TABLE_PICKER_COLS = 8

const tablePickerCells = Array.from(
  { length: TABLE_PICKER_ROWS * TABLE_PICKER_COLS },
  (_, index) => ({
    row: Math.floor(index / TABLE_PICKER_COLS) + 1,
    col: (index % TABLE_PICKER_COLS) + 1,
  }),
)

const EMOJIS = [
  '😀',
  '😄',
  '😁',
  '🙂',
  '😉',
  '😍',
  '🤔',
  '😎',
  '🥳',
  '😅',
  '😢',
  '😡',
  '👍',
  '👎',
  '👏',
  '🙏',
  '🤝',
  '👌',
  '💪',
  '🎉',
  '💡',
  '✅',
  '❌',
  '⚠️',
  '🔥',
  '✨',
  '❤️',
  '⭐',
  '📌',
  '🚀',
  '📎',
  '📝',
  '📅',
  '📊',
  '🔒',
  '🔍',
  '💬',
  '📢',
  '🎯',
  '🏆',
] as const

const floatingRef = ref<HTMLElement>()
const customColorInput = ref<HTMLInputElement>()
const floatingPos = ref<FloatingPosition>({ x: 0, y: 0, placement: 'bottom' })
const tablePickerRows = ref(0)
const tablePickerCols = ref(0)

const currentColor = computed(() => props.color || '#0f172a')

const tableSizeLabel = computed(() => {
  const rows = tablePickerRows.value || 3
  const cols = tablePickerCols.value || 3
  return props.labels.tableSize.replace('{rows}', String(rows)).replace('{cols}', String(cols))
})

function previewTableSize(rows: number, cols: number) {
  tablePickerRows.value = rows
  tablePickerCols.value = cols
}

function handleCustomColorInput(event: Event) {
  emit('input-color', (event.target as HTMLInputElement).value)
}

function estimatePosition() {
  if (!props.anchor) return
  const rect = props.anchor.getBoundingClientRect()
  floatingPos.value = {
    x: Math.round(rect.left),
    y: Math.round(rect.bottom + 6),
    placement: 'bottom',
  }
}

function updatePosition() {
  if (!props.anchor || !floatingRef.value) return
  floatingPos.value = computeFloatingPosition(props.anchor, floatingRef.value, {
    offset: 6,
    margin: 8,
  })
}

watch([() => props.kind, () => props.anchor], ([kind]) => {
  if (kind === 'table') {
    tablePickerRows.value = 0
    tablePickerCols.value = 0
  }
  estimatePosition()
  void nextTick(() => {
    updatePosition()
  })
})

onMounted(() => {
  if (props.kind === 'table') {
    tablePickerRows.value = 0
    tablePickerCols.value = 0
  }
  estimatePosition()
  updatePosition()
})

defineExpose({
  updatePosition,
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="floatingRef"
      class="w-tiptap-editor__floating"
      :data-theme="scopedTheme"
      :data-placement="floatingPos.placement"
      :style="{ left: `${floatingPos.x}px`, top: `${floatingPos.y}px` }"
      @mousedown.prevent
    >
      <div
        v-if="kind === 'block'"
        class="w-tiptap-editor__dropdown-list"
        role="listbox"
        :aria-label="labels.paragraphStyle"
      >
        <button
          v-for="option in BLOCK_OPTIONS"
          :key="option.value"
          type="button"
          role="option"
          class="w-tiptap-editor__dropdown-item"
          :class="[option.previewClass, { 'is-selected': currentBlock === option.value }]"
          :aria-selected="currentBlock === option.value"
          :data-option-value="option.value"
          @click="emit('select-block', option.value)"
        >
          <span>{{ labels[option.label] }}</span>
          <ToolbarIcon
            v-if="currentBlock === option.value"
            name="check"
            class="w-tiptap-editor__dropdown-check"
          />
        </button>
      </div>

      <div
        v-else-if="kind === 'font'"
        class="w-tiptap-editor__dropdown-list w-tiptap-editor__dropdown-list--font"
        role="listbox"
        :aria-label="labels.fontFamily"
      >
        <button
          v-for="font in TIPTAP_FONT_FAMILIES"
          :key="font.label"
          type="button"
          role="option"
          class="w-tiptap-editor__dropdown-item"
          :class="{ 'is-selected': currentFontFamily === font.value }"
          :aria-selected="currentFontFamily === font.value"
          :data-option-value="font.value"
          :style="font.value ? { fontFamily: font.value } : undefined"
          @click="emit('select-font', font.value)"
        >
          <span>{{ font.label }}</span>
          <ToolbarIcon
            v-if="currentFontFamily === font.value"
            name="check"
            class="w-tiptap-editor__dropdown-check"
          />
        </button>
      </div>

      <div
        v-else-if="kind === 'size'"
        class="w-tiptap-editor__dropdown-list w-tiptap-editor__dropdown-list--size"
        role="listbox"
        :aria-label="labels.fontSize"
      >
        <button
          type="button"
          role="option"
          class="w-tiptap-editor__dropdown-item"
          :class="{ 'is-selected': currentFontSize === '' }"
          :aria-selected="currentFontSize === ''"
          data-option-value=""
          @click="emit('select-size', '')"
        >
          <span>{{ labels.defaultSize }}</span>
          <ToolbarIcon
            v-if="currentFontSize === ''"
            name="check"
            class="w-tiptap-editor__dropdown-check"
          />
        </button>
        <button
          v-for="size in FONT_SIZES"
          :key="size"
          type="button"
          role="option"
          class="w-tiptap-editor__dropdown-item"
          :class="{ 'is-selected': currentFontSize === size }"
          :aria-selected="currentFontSize === size"
          :data-option-value="size"
          @click="emit('select-size', size)"
        >
          <span class="is-tabular">{{ size.replace('px', '') }} px</span>
          <ToolbarIcon
            v-if="currentFontSize === size"
            name="check"
            class="w-tiptap-editor__dropdown-check"
          />
        </button>
      </div>

      <div
        v-else-if="kind === 'color'"
        class="w-tiptap-editor__color-panel"
        role="group"
        :aria-label="labels.color"
      >
        <div class="w-tiptap-editor__color-grid">
          <button
            v-for="swatch in TEXT_COLORS"
            :key="swatch"
            type="button"
            class="w-tiptap-editor__color-swatch"
            :class="{ 'is-selected': color.toLowerCase() === swatch }"
            :style="{ background: swatch }"
            :aria-label="swatch"
            @click="emit('select-color', swatch)"
          />
        </div>
        <div class="w-tiptap-editor__color-actions">
          <button
            type="button"
            class="w-tiptap-editor__color-action"
            @click="emit('select-color', '')"
          >
            {{ labels.colorReset }}
          </button>
          <button
            type="button"
            class="w-tiptap-editor__color-action"
            @click="customColorInput?.click()"
          >
            {{ labels.colorCustom }}
          </button>
          <input
            ref="customColorInput"
            class="w-tiptap-editor__color-input"
            type="color"
            tabindex="-1"
            aria-hidden="true"
            :value="currentColor"
            @input="handleCustomColorInput"
          />
        </div>
      </div>

      <div
        v-else-if="kind === 'highlight'"
        class="w-tiptap-editor__color-panel"
        role="group"
        :aria-label="labels.highlight"
      >
        <div class="w-tiptap-editor__color-grid w-tiptap-editor__color-grid--highlight">
          <button
            v-for="swatch in HIGHLIGHT_COLORS"
            :key="swatch"
            type="button"
            class="w-tiptap-editor__color-swatch"
            :class="{
              'is-selected': highlightActive && highlightColor === swatch,
            }"
            :style="{ background: swatch }"
            :aria-label="swatch"
            @click="emit('select-highlight', swatch)"
          />
        </div>
        <div class="w-tiptap-editor__color-actions">
          <button
            type="button"
            class="w-tiptap-editor__color-action"
            @click="emit('select-highlight', '')"
          >
            {{ labels.highlightReset }}
          </button>
        </div>
      </div>

      <div
        v-else-if="kind === 'table'"
        class="w-tiptap-editor__table-picker"
        role="group"
        :aria-label="labels.insertTablePanel"
      >
        <div class="w-tiptap-editor__table-picker-head">
          <span>{{ labels.insertTablePanel }}</span>
          <span class="w-tiptap-editor__table-picker-size">{{ tableSizeLabel }}</span>
        </div>
        <div class="w-tiptap-editor__table-picker-grid">
          <button
            v-for="cell in tablePickerCells"
            :key="`${cell.row}-${cell.col}`"
            type="button"
            class="w-tiptap-editor__table-picker-cell"
            :class="{
              'is-active': cell.row <= tablePickerRows && cell.col <= tablePickerCols,
            }"
            :data-rows="cell.row"
            :data-cols="cell.col"
            :aria-label="`${cell.row} × ${cell.col}`"
            @pointerenter="previewTableSize(cell.row, cell.col)"
            @focus="previewTableSize(cell.row, cell.col)"
            @click="emit('insert-table', cell.row, cell.col)"
          />
        </div>
      </div>

      <div
        v-else-if="kind === 'emoji'"
        class="w-tiptap-editor__emoji-panel"
        role="group"
        :aria-label="labels.emoji"
      >
        <button
          v-for="emoji in EMOJIS"
          :key="emoji"
          type="button"
          class="w-tiptap-editor__emoji"
          :aria-label="emoji"
          @click="emit('insert-emoji', emoji)"
        >
          {{ emoji }}
        </button>
      </div>
    </div>
  </Teleport>
</template>
