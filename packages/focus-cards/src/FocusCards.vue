<script setup lang="ts">
import { computed, ref, shallowRef, watch, type CSSProperties } from 'vue'
import type {
  FocusCardItem,
  FocusCardsEmits,
  FocusCardsExpose,
  FocusCardsProps,
  FocusCardsSlots,
} from './types'

const props = withDefaults(defineProps<FocusCardsProps>(), {
  columns: 3,
  gap: 20,
  height: 320,
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<FocusCardsEmits>()
defineSlots<FocusCardsSlots>()

const rootRef = shallowRef<HTMLElement | null>(null)
const focusedIndex = ref<number | null>(null)
let hoveredIndex: number | null = null

function toCssUnit(value: number | string, fallback = '320px'): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? `${value}px` : fallback
  }
  const trimmed = value.trim()
  if (!trimmed) return fallback
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const numeric = Number(trimmed)
    return Number.isFinite(numeric) && numeric >= 0 ? `${numeric}px` : fallback
  }
  return trimmed
}

const safeColumns = computed(() =>
  Number.isFinite(props.columns) ? Math.max(1, Math.round(props.columns)) : 3,
)

const safeGap = computed(() => (Number.isFinite(props.gap) ? Math.max(0, props.gap) : 20))

const gridStyle = computed<CSSProperties>(() => ({
  '--w-focus-cards-columns': `${safeColumns.value}`,
  '--w-focus-cards-columns-md': `${Math.min(2, safeColumns.value)}`,
  '--w-focus-cards-gap': `${safeGap.value}px`,
  '--w-focus-cards-height': toCssUnit(props.height),
}))

function isDimmed(index: number): boolean {
  return focusedIndex.value !== null && focusedIndex.value !== index
}

function setFocused(index: number) {
  if (focusedIndex.value === index) return
  focusedIndex.value = index
}

function clearFocused() {
  focusedIndex.value = null
}

function blur() {
  clearFocused()
}

watch(focusedIndex, (index) => {
  emit('change', index)
})

watch(
  () => props.cards.length,
  (len) => {
    if (hoveredIndex !== null && hoveredIndex >= len) {
      hoveredIndex = null
    }
    if (focusedIndex.value !== null && focusedIndex.value >= len) {
      focusedIndex.value = null
    }
  },
)

function handleCardPointerEnter(index: number) {
  hoveredIndex = index
  setFocused(index)
}

function handlePointerLeave() {
  hoveredIndex = null
  const active = typeof document !== 'undefined' ? document.activeElement : null
  if (active instanceof Node && rootRef.value?.contains(active)) {
    const cardNodes = rootRef.value.querySelectorAll('.w-focus-cards__card')
    const activeIdx = Array.from(cardNodes).findIndex((node) => node.contains(active))
    if (activeIdx >= 0) {
      setFocused(activeIdx)
      return
    }
  }
  clearFocused()
}

function handleFocusOut(event: FocusEvent) {
  const target = event.relatedTarget
  if (target instanceof Node && rootRef.value?.contains(target)) return
  if (hoveredIndex !== null) {
    setFocused(hoveredIndex)
    return
  }
  clearFocused()
}

function handleSelect(card: FocusCardItem, index: number) {
  emit('select', card, index)
}

defineExpose<FocusCardsExpose>({
  get focusedIndex() {
    return focusedIndex.value
  },
  blur,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-focus-cards"
    :class="props.classes?.root"
    :style="[gridStyle, props.styles?.root]"
    role="group"
    aria-label="聚焦卡片"
    @pointerleave="handlePointerLeave"
    @focusout="handleFocusOut"
  >
    <button
      v-for="(card, index) in props.cards"
      :key="card.id ?? `${card.title}-${index}`"
      type="button"
      class="w-focus-cards__card"
      :class="[
        props.classes?.card,
        { 'is-dimmed': isDimmed(index), 'is-focused': focusedIndex === index },
      ]"
      :style="props.styles?.card"
      :aria-label="card.title"
      @pointerenter="handleCardPointerEnter(index)"
      @focus="setFocused(index)"
      @click="handleSelect(card, index)"
    >
      <span class="w-focus-cards__media">
        <slot name="card" :card="card" :index="index" :focused="focusedIndex === index">
          <img
            class="w-focus-cards__image"
            :class="props.classes?.image"
            :style="props.styles?.image"
            :src="card.src"
            :alt="card.alt ?? card.title"
            :loading="index < 3 ? 'eager' : 'lazy'"
            draggable="false"
          />
          <span
            class="w-focus-cards__overlay"
            :class="props.classes?.overlay"
            :style="props.styles?.overlay"
          >
            <span class="w-focus-cards__title">{{ card.title }}</span>
          </span>
        </slot>
      </span>
    </button>
  </div>
</template>
