<script setup lang="ts">
import { computed, ref, shallowRef, watch, type CSSProperties } from 'vue'
import type {
  ImageAccordionEmits,
  ImageAccordionExpose,
  ImageAccordionProps,
  ImageAccordionSlots,
} from './types'

const props = withDefaults(defineProps<ImageAccordionProps>(), {
  gap: 8,
  height: 300,
  open: 50,
  reach: 35,
  bounce: 10,
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<ImageAccordionEmits>()
defineSlots<ImageAccordionSlots>()

/** Extra width the active panel can claim beyond its base flex-grow of 1. */
const GROWTH = 8

const rootRef = shallowRef<HTMLElement | null>(null)
const activeIndex = ref<number | null>(null)
const itemRefs: (HTMLButtonElement | null)[] = []
let isHovered = false

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, value))
}

function toCssUnit(value: number | string, fallback = '300px'): string {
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

const gap = computed(() => clamp(props.gap, 0, 20))
const open = computed(() => clamp(props.open, 0, 100) / 100)
const spread = computed(() => 0.35 + (clamp(props.reach, 0, 100) / 100) * 1)

/** Wider bounce values push the final cubic-bezier control point past 1. */
const easing = computed(() => {
  const bounce = clamp(props.bounce, 0, 100) / 100
  return `cubic-bezier(0.2, 0.9, 0.25, ${(1 + bounce * 0.4).toFixed(3)})`
})

const rootStyle = computed<CSSProperties>(() => ({
  '--w-image-accordion-gap': `${gap.value}px`,
  '--w-image-accordion-height': toCssUnit(props.height),
  '--w-image-accordion-radius': `${Math.min(gap.value, 12)}px`,
  '--w-image-accordion-ease': easing.value,
}))

function weightFor(index: number): number {
  const active = activeIndex.value
  if (active === null) return 0
  const distance = index - active
  return Math.exp(-(distance * distance) / (2 * spread.value * spread.value))
}

function itemStyle(index: number): CSSProperties {
  return { flexGrow: 1 + GROWTH * open.value * weightFor(index) }
}

function itemLabel(index: number): string {
  return props.items[index]?.alt || `图片 ${index + 1}`
}

function setActive(index: number | null) {
  if (activeIndex.value === index) return
  activeIndex.value = index
}

function collapse() {
  setActive(null)
}

watch(activeIndex, (index) => {
  emit('change', index)
})

watch(
  () => props.items.length,
  (len) => {
    itemRefs.length = len
    if (activeIndex.value !== null && activeIndex.value >= len) {
      activeIndex.value = null
    }
  },
)

function setItemRef(element: Element | null, index: number) {
  itemRefs[index] = element instanceof HTMLButtonElement ? element : null
}

function handleClick(index: number) {
  const item = props.items[index]
  if (item) emit('select', item, index)
}

function handleKeydown(event: KeyboardEvent, index: number) {
  const last = props.items.length - 1
  if (last < 0) return

  let next: number

  switch (event.key) {
    case 'ArrowRight':
      next = index >= last ? 0 : index + 1
      break
    case 'ArrowLeft':
      next = index <= 0 ? last : index - 1
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = last
      break
    default:
      return
  }

  event.preventDefault()
  itemRefs[next]?.focus()
}

function handleItemPointerEnter(index: number) {
  isHovered = true
  setActive(index)
}

function handlePointerLeave() {
  isHovered = false
  const activeEl = typeof document !== 'undefined' ? document.activeElement : null
  if (activeEl instanceof Node && rootRef.value?.contains(activeEl)) {
    const focusedIndex = itemRefs.findIndex((node) => node?.contains(activeEl))
    if (focusedIndex >= 0) {
      setActive(focusedIndex)
      return
    }
  }
  collapse()
}

function handleFocusOut(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Node && rootRef.value?.contains(next)) return
  if (isHovered) return
  collapse()
}

defineExpose<ImageAccordionExpose>({
  get activeIndex() {
    return activeIndex.value
  },
  collapse,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-image-accordion"
    :class="props.classes?.root"
    :style="[rootStyle, props.styles?.root]"
    role="group"
    aria-label="图片手风琴"
    @pointerleave="handlePointerLeave"
    @focusout="handleFocusOut"
  >
    <button
      v-for="(item, index) in props.items"
      :key="`${item.src}-${index}`"
      :ref="(element) => setItemRef(element as Element | null, index)"
      type="button"
      class="w-image-accordion__item"
      :class="[props.classes?.item, { 'is-active': activeIndex === index }]"
      :style="[itemStyle(index), props.styles?.item]"
      :aria-label="itemLabel(index)"
      :aria-expanded="activeIndex === index"
      @pointerenter="handleItemPointerEnter(index)"
      @focus="setActive(index)"
      @click="handleClick(index)"
      @keydown="handleKeydown($event, index)"
    >
      <slot name="item" :item="item" :index="index" :active="activeIndex === index">
        <img
          class="w-image-accordion__image"
          :class="props.classes?.image"
          :style="props.styles?.image"
          :src="item.src"
          :alt="item.alt ?? ''"
          :loading="index === 0 ? 'eager' : 'lazy'"
          draggable="false"
        />
      </slot>
    </button>
  </div>
</template>
