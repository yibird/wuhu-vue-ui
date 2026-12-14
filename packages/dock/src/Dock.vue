<script setup lang="ts">
import { usePrefersReducedMotion } from '@wuhu-vue-ui/core'
import { Tooltip } from '@wuhu-vue-ui/tooltip'
import { computed, onBeforeUnmount, ref, shallowReactive, toRaw, watch } from 'vue'
import type { TooltipPlacement } from '@wuhu-vue-ui/tooltip'
import type { ComponentPublicInstance } from 'vue'
import type { DockItem, DockProps, DockSlots } from './types'
import { useDockSpring } from './useDockSpring'

const props = withDefaults(defineProps<DockProps>(), {
  position: 'bottom',
  magnification: true,
  baseSize: 48,
  maxScale: 1.6,
  gap: 8,
})

const emit = defineEmits<{
  select: [item: DockItem, event: Event]
}>()

defineSlots<DockSlots>()

const itemRefs = shallowReactive<(HTMLElement | null)[]>([])
const hoverIndex = ref(-1)
const focusIndex = ref(-1)
const hovering = ref(false)
/**
 * Hover and focus are tracked separately: a pointer leave must not clear the
 * highlight of a keyboard-focused item, and a blur must not clear hover.
 */
const activeIndex = computed(() => (focusIndex.value >= 0 ? focusIndex.value : hoverIndex.value))

const prefersReducedMotion = usePrefersReducedMotion()
let pointerPosition: { x: number; y: number } | null = null

const items = computed(() => props.items ?? [])
const isHorizontal = computed(() => props.position === 'bottom' || props.position === 'top')
const safeBaseSize = computed(() =>
  Number.isFinite(props.baseSize) && props.baseSize > 0 ? props.baseSize : 48,
)
const safeGap = computed(() => (Number.isFinite(props.gap) && props.gap >= 0 ? props.gap : 8))
const maxScale = computed(() =>
  Number.isFinite(props.maxScale) ? Math.max(1, props.maxScale) : 1.6,
)

const activeItem = computed<DockItem | null>(() => {
  const index = activeIndex.value
  const item = index >= 0 ? items.value[index] : undefined
  return item && !item.disabled && !item.separator ? item : null
})

const activeAnchor = computed<HTMLElement | null>(() =>
  activeItem.value ? (itemRefs[activeIndex.value] ?? null) : null,
)

/** Tooltips sit on the far side of the dock from the magnified item tile. */
const tooltipPlacement = computed<TooltipPlacement>(() => {
  switch (props.position) {
    case 'top':
      return 'bottom'
    case 'left':
      return 'right'
    case 'right':
      return 'left'
    default:
      return 'top'
  }
})

const rootStyle = computed<Record<string, string>>(() => ({
  '--w-dock-size': `${safeBaseSize.value}px`,
  '--w-dock-gap': `${safeGap.value}px`,
  '--w-dock-max-scale': `${maxScale.value}`,
}))

function computeTargetScales(): number[] {
  const pointer = pointerPosition
  if (!pointer || !props.magnification) {
    return items.value.map(() => 1)
  }

  const horizontal = isHorizontal.value
  const cursor = horizontal ? pointer.x : pointer.y
  // Influence radius gives nearby siblings a soft organic wave as the cursor glides.
  const radius = Math.max(safeBaseSize.value * 2.75, 1)

  return items.value.map((item, index) => {
    if (item.separator || item.disabled) return 1
    const element = itemRefs[index]
    if (!element) return 1

    const rect = element.getBoundingClientRect()
    const center = horizontal ? rect.left + rect.width / 2 : rect.top + rect.height / 2
    const distance = Math.abs(cursor - center)
    if (distance >= radius) return 1

    // Cosine bell curve keeps both the peak and outer falloff C-infinity smooth.
    const eased = 0.5 * (1 + Math.cos((Math.PI * distance) / radius))
    return 1 + (maxScale.value - 1) * eased
  })
}

const spring = useDockSpring({
  computeTargets: computeTargetScales,
  isPointerActive: () => hovering.value && pointerPosition !== null && props.magnification,
  reducedMotion: () => prefersReducedMotion.value,
})

const scales = spring.scales

const tooltipOffset = computed(
  () =>
    (props.magnification && activeIndex.value >= 0
      ? safeBaseSize.value * (scaleFor(activeIndex.value) - 1)
      : 0) + 12,
)

function isActive(index: number): boolean {
  return activeIndex.value === index
}

function scaleFor(index: number): number {
  return scales.value[index] ?? 1
}

function itemStyle(index: number): Record<string, string> {
  return {
    transform: `scale(${scaleFor(index)})`,
  }
}

/**
 * Reserve layout space for the scaled icon so neighbouring items are pushed
 * apart instead of being painted over. Both the box and transform share the
 * same spring value so they expand and contract in lockstep.
 */
function itemWrapStyle(index: number): Record<string, string> {
  const size = `${safeBaseSize.value * scaleFor(index)}px`
  return isHorizontal.value ? { width: size } : { height: size }
}

function fallbackInitial(label: string): string {
  return Array.from(label)[0] ?? ''
}

function imageSource(item: DockItem): string | undefined {
  return typeof item.icon === 'string' ? item.icon : undefined
}

function componentIcon(item: DockItem): DockItem['icon'] {
  return typeof item.icon === 'string' || !item.icon ? undefined : toRaw(item.icon)
}

function setItemRef(el: Element | ComponentPublicInstance | null, index: number) {
  if (el instanceof HTMLElement) {
    itemRefs[index] = el
  } else if (index < items.value.length) {
    itemRefs[index] = null
  }
}

function onPointerMove(event: PointerEvent) {
  if (!props.magnification) return
  hovering.value = true
  pointerPosition = { x: event.clientX, y: event.clientY }
  spring.wake()
}

function handlePointerEnter(event: PointerEvent) {
  hovering.value = true
  if (!props.magnification) return
  pointerPosition = { x: event.clientX, y: event.clientY }
  spring.wake()
}

function onPointerLeave() {
  pointerPosition = null
  hovering.value = false
  hoverIndex.value = -1
  spring.reset()
}

function handleItemBlur(index: number) {
  if (focusIndex.value === index) focusIndex.value = -1
}

function navigate(item: DockItem) {
  if (!item.url || typeof window === 'undefined') return
  window.open(item.url, item.target ?? '_self', 'noopener,noreferrer')
}

function activate(item: DockItem | undefined, index: number, event: Event) {
  if (!item || item.disabled || item.separator) return

  focusIndex.value = index

  if (typeof item.command === 'function') {
    item.command(item, event)
  } else if (item.url) {
    navigate(item)
  }

  emit('select', item, event)
}

/**
 * Re-size spring channels when the item list or layout props change. Watching
 * only the array reference misses in-place `push`/`splice`/`sort`.
 */
const itemsSignature = computed(() =>
  items.value
    .map((item) => `${item.id ?? (item.separator ? '|' : item.label)}:${item.disabled ? 1 : 0}`)
    .join('\u0000'),
)

watch(
  [
    itemsSignature,
    () => props.position,
    safeBaseSize,
    safeGap,
    maxScale,
    () => props.magnification,
  ],
  () => {
    const len = items.value.length
    itemRefs.length = len
    if (hoverIndex.value >= len || items.value[hoverIndex.value]?.disabled) hoverIndex.value = -1
    if (focusIndex.value >= len || items.value[focusIndex.value]?.disabled) focusIndex.value = -1
    spring.resize(len)
    if (hovering.value && pointerPosition !== null && props.magnification) {
      spring.wake()
    } else if (!props.magnification) {
      spring.reset()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  pointerPosition = null
  spring.stop()
})
</script>

<template>
  <ul
    class="w-dock"
    :class="[`w-dock--${position}`, { 'is-magnifying': spring.isAnimating.value }]"
    :style="rootStyle"
    @pointerenter="handlePointerEnter"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <template v-for="(item, index) in items" :key="item.id ?? index">
      <li v-if="item.separator" class="w-dock__separator" aria-hidden="true" />
      <li v-else class="w-dock__item-wrap" :style="itemWrapStyle(index)">
        <button
          :ref="(el) => setItemRef(el, index)"
          type="button"
          class="w-dock__item"
          :class="{ 'is-active': isActive(index), 'is-disabled': item.disabled }"
          :disabled="item.disabled"
          :aria-label="item.label"
          @pointerenter="hoverIndex = index"
          @focus="focusIndex = index"
          @blur="handleItemBlur(index)"
          @click="activate(item, index, $event)"
        >
          <span class="w-dock__inner" :style="itemStyle(index)">
            <slot name="item" :item="item" :index="index" :active="isActive(index)">
              <span class="w-dock__icon">
                <slot name="icon" :item="item">
                  <img
                    v-if="imageSource(item)"
                    class="w-dock__image"
                    :src="imageSource(item)"
                    alt=""
                    draggable="false"
                  />
                  <component
                    :is="componentIcon(item)"
                    v-else-if="componentIcon(item)"
                    class="w-dock__svg"
                  />
                  <span v-else class="w-dock__fallback" aria-hidden="true">
                    {{ fallbackInitial(item.label) }}
                  </span>
                </slot>
              </span>
            </slot>
          </span>
        </button>
      </li>
    </template>

    <Tooltip
      :open="activeItem !== null"
      :anchor="activeAnchor"
      :placement="tooltipPlacement"
      :offset="tooltipOffset"
    >
      <template #content>
        <slot v-if="activeItem" name="tooltip" :item="activeItem">{{ activeItem.label }}</slot>
      </template>
    </Tooltip>
  </ul>
</template>
