<script setup lang="ts">
import { usePrefersReducedMotion } from '@wuhu-vue-ui/core'
import { Tooltip } from '@wuhu-vue-ui/tooltip'
import { computed, onBeforeUnmount, reactive, ref, shallowReactive, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import type {
  AnimatedTooltipEmits,
  AnimatedTooltipItem,
  AnimatedTooltipProps,
  AnimatedTooltipSlots,
} from './types'
import { useAnimatedTooltipSpring } from './useAnimatedTooltipSpring'

const props = withDefaults(defineProps<AnimatedTooltipProps>(), {
  size: 56,
  overlap: 16,
  placement: 'top',
  offset: 12,
  maxRotate: 18,
  maxTranslateX: 20,
  showGlow: true,
  teleportTo: 'body',
})

const emit = defineEmits<AnimatedTooltipEmits>()

defineSlots<AnimatedTooltipSlots>()

const itemRefs = shallowReactive<(HTMLElement | null)[]>([])
const failedImages = reactive<Record<string, boolean>>({})
const hoverId = ref<AnimatedTooltipItem['id'] | null>(null)
const focusId = ref<AnimatedTooltipItem['id'] | null>(null)
/**
 * Snapshot each item's last spring transform so a leaving tooltip keeps its
 * exact tilt & position while another avatar immediately starts a new spring.
 * Plain Map avoids triggering an extra reactive flush on every 60fps spring frame.
 */
const frozenTransforms = new Map<AnimatedTooltipItem['id'], string>()

const prefersReducedMotion = usePrefersReducedMotion()
let pointerFocusing = false
let cachedTriggerRect: { id: AnimatedTooltipItem['id']; rect: DOMRect } | null = null
let listeningViewport = false

const items = computed(() => props.items ?? [])

function findActiveIndexById(id: AnimatedTooltipItem['id'] | null): number {
  if (id === null) return -1
  return items.value.findIndex((item) => item.id === id && !item.disabled)
}

const hoverIndex = computed(() => findActiveIndexById(hoverId.value))
const focusIndex = computed(() => findActiveIndexById(focusId.value))
const activeIndex = computed(() => (hoverIndex.value >= 0 ? hoverIndex.value : focusIndex.value))

const safeSize = computed(() => (Number.isFinite(props.size) ? Math.max(24, props.size) : 56))
const safeOverlap = computed(() =>
  Number.isFinite(props.overlap) ? Math.max(0, props.overlap) : 16,
)

const rootStyle = computed<Record<string, string>>(() => ({
  '--w-animated-tooltip-size': `${safeSize.value}px`,
  '--w-animated-tooltip-overlap': `${safeOverlap.value}px`,
}))

const enterOffsetY = computed(() => {
  if (props.placement.startsWith('bottom')) return -20
  if (props.placement.startsWith('left') || props.placement.startsWith('right')) return 12
  return 20
})

const spring = useAnimatedTooltipSpring({
  maxTranslateX: () => (Number.isFinite(props.maxTranslateX) ? props.maxTranslateX : 20),
  maxRotate: () => (Number.isFinite(props.maxRotate) ? props.maxRotate : 18),
  reducedMotion: () => prefersReducedMotion.value,
})

const liveTransform = computed(() => {
  const { translateX, translateY, rotate, scale } = spring.state.value
  return `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotate}deg) scale(${scale})`
})

watch(liveTransform, (value) => {
  const index = activeIndex.value
  const item = index >= 0 ? items.value[index] : undefined
  if (item) {
    frozenTransforms.set(item.id, value)
  }
})

watch(activeIndex, (nextIndex) => {
  if (nextIndex < 0) {
    spring.stop()
    invalidateTriggerRect()
    syncViewportTracking(false)
  }
  const nextItem = nextIndex >= 0 ? (items.value[nextIndex] ?? null) : null
  emit('active-change', nextItem, nextIndex)
})

watch([hoverIndex, focusIndex], () => {
  let clearedHover = false
  if (hoverId.value !== null && hoverIndex.value < 0) {
    hoverId.value = null
    clearedHover = true
    invalidateTriggerRect()
    syncViewportTracking(false)
  }
  if (focusId.value !== null && focusIndex.value < 0) {
    focusId.value = null
  }
  if (clearedHover && focusIndex.value >= 0) {
    spring.enter(0, enterOffsetY.value)
  }
})

watch(items, (nextItems) => {
  itemRefs.length = nextItems.length
  const validIds = new Set(nextItems.map((item) => item.id))
  for (const id of frozenTransforms.keys()) {
    if (!validIds.has(id)) frozenTransforms.delete(id)
  }
})

function invalidateTriggerRect() {
  cachedTriggerRect = null
}

function syncViewportTracking(active: boolean) {
  if (typeof window === 'undefined') return
  if (active && !listeningViewport) {
    listeningViewport = true
    window.addEventListener('scroll', invalidateTriggerRect, { capture: true, passive: true })
    window.addEventListener('resize', invalidateTriggerRect, { passive: true })
  } else if (!active && listeningViewport) {
    listeningViewport = false
    window.removeEventListener('scroll', invalidateTriggerRect, true)
    window.removeEventListener('resize', invalidateTriggerRect)
  }
}

onBeforeUnmount(() => {
  syncViewportTracking(false)
  invalidateTriggerRect()
})

function setItemRef(el: Element | ComponentPublicInstance | null, index: number) {
  itemRefs[index] = el instanceof HTMLElement ? el : null
}

function isActive(index: number): boolean {
  const item = items.value[index]
  if (!item || item.disabled) return false
  return activeIndex.value === index
}

function imageKey(item: AnimatedTooltipItem): string {
  return `${String(item.id)}::${item.image ?? ''}`
}

function hasUsableImage(item: AnimatedTooltipItem): boolean {
  return Boolean(item.image) && !failedImages[imageKey(item)]
}

function handleImageError(item: AnimatedTooltipItem) {
  failedImages[imageKey(item)] = true
}

function initialsOf(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return '?'
  const parts = trimmed.split(/\s+/)
  if (parts.length >= 2) {
    const first = Array.from(parts[0] ?? '')[0] ?? ''
    const second = Array.from(parts[1] ?? '')[0] ?? ''
    return `${first}${second}`.toUpperCase()
  }
  return Array.from(trimmed).slice(0, 2).join('').toUpperCase()
}

function pointerOffsetNormalized(
  event: PointerEvent,
  item: AnimatedTooltipItem,
  index: number,
  forceMeasure = false,
): number {
  const element = itemRefs[index]
  if (!element) return 0
  let rect = !forceMeasure && cachedTriggerRect?.id === item.id ? cachedTriggerRect.rect : null
  if (!rect) {
    rect = element.getBoundingClientRect()
    cachedTriggerRect = { id: item.id, rect }
  }
  const halfWidth = rect.width / 2
  if (halfWidth <= 0) return 0
  return (event.clientX - (rect.left + halfWidth)) / halfWidth
}

function handlePointerEnter(item: AnimatedTooltipItem, index: number, event: PointerEvent) {
  if (item.disabled) return
  hoverId.value = item.id
  syncViewportTracking(true)
  spring.enter(pointerOffsetNormalized(event, item, index, true), enterOffsetY.value)
}

function handlePointerMove(item: AnimatedTooltipItem, index: number, event: PointerEvent) {
  if (item.disabled) return
  if (hoverId.value !== item.id) {
    hoverId.value = item.id
    syncViewportTracking(true)
    spring.enter(pointerOffsetNormalized(event, item, index, true), enterOffsetY.value)
    return
  }
  spring.track(pointerOffsetNormalized(event, item, index, false))
}

function handlePointerLeave(item: AnimatedTooltipItem) {
  pointerFocusing = false
  if (hoverId.value === item.id) {
    hoverId.value = null
    invalidateTriggerRect()
    syncViewportTracking(false)
    if (focusIndex.value >= 0) {
      if (focusId.value === item.id) {
        spring.recenter()
      } else {
        spring.enter(0, enterOffsetY.value)
      }
    }
  }
}

function handlePointerDown() {
  pointerFocusing = true
}

function handlePointerUp() {
  queueMicrotask(() => {
    pointerFocusing = false
  })
}

function handleFocus(item: AnimatedTooltipItem, event: FocusEvent) {
  if (item.disabled) return
  const fromPointer = pointerFocusing
  pointerFocusing = false
  if (fromPointer) return

  const target = event.currentTarget as HTMLElement | null
  if (target && typeof target.matches === 'function') {
    try {
      if (document.activeElement === target && !target.matches(':focus-visible')) {
        return
      }
    } catch {
      // Fall back to showing tooltip if `:focus-visible` is unsupported.
    }
  }

  focusId.value = item.id
  if (hoverIndex.value < 0) {
    spring.enter(0, enterOffsetY.value)
  }
}

function handleBlur(item: AnimatedTooltipItem) {
  pointerFocusing = false
  if (focusId.value === item.id) {
    focusId.value = null
  }
}

function handleTooltipOpenChange(open: boolean, item: AnimatedTooltipItem) {
  if (!open) {
    const hadHover = hoverId.value === item.id
    if (focusId.value === item.id) {
      focusId.value = null
    }
    if (hadHover) {
      hoverId.value = null
      invalidateTriggerRect()
      syncViewportTracking(false)
      if (focusIndex.value >= 0) {
        spring.enter(0, enterOffsetY.value)
      }
    }
  }
}

function handleSelect(item: AnimatedTooltipItem, event: Event) {
  if (item.disabled) return
  emit('select', item, event)
}

function cardStyle(item: AnimatedTooltipItem, index: number): Record<string, string> {
  const transform = isActive(index) ? liveTransform.value : (frozenTransforms.get(item.id) ?? '')
  return transform ? { transform } : {}
}
</script>

<template>
  <ul class="w-animated-tooltip" :style="rootStyle">
    <li
      v-for="(item, index) in items"
      :key="item.id"
      class="w-animated-tooltip__item"
      :class="{ 'is-active': isActive(index), 'is-disabled': item.disabled }"
    >
      <button
        :ref="(el) => setItemRef(el, index)"
        type="button"
        class="w-animated-tooltip__trigger"
        :class="{ 'is-active': isActive(index), 'is-disabled': item.disabled }"
        :disabled="item.disabled"
        :aria-label="item.designation ? `${item.name} - ${item.designation}` : item.name"
        @pointerenter="handlePointerEnter(item, index, $event)"
        @pointermove="handlePointerMove(item, index, $event)"
        @pointerleave="handlePointerLeave(item)"
        @pointerdown="handlePointerDown"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerUp"
        @focus="handleFocus(item, $event)"
        @blur="handleBlur(item)"
        @click="handleSelect(item, $event)"
      >
        <slot name="avatar" :item="item" :index="index" :active="isActive(index)">
          <img
            v-if="hasUsableImage(item)"
            class="w-animated-tooltip__avatar"
            :src="item.image"
            :alt="item.alt ?? item.name"
            draggable="false"
            @error="handleImageError(item)"
          />
          <span v-else class="w-animated-tooltip__fallback" aria-hidden="true">
            {{ initialsOf(item.name) }}
          </span>
        </slot>
      </button>

      <Tooltip
        :open="isActive(index)"
        :anchor="itemRefs[index] ?? null"
        :placement="placement"
        :offset="offset"
        :arrow="false"
        :teleport-to="teleportTo"
        @update:open="handleTooltipOpenChange($event, item)"
      >
        <template #content>
          <div
            class="w-animated-tooltip__card"
            :class="{ 'is-animating': isActive(index) && spring.isAnimating.value }"
            :style="cardStyle(item, index)"
          >
            <template v-if="showGlow">
              <span
                class="w-animated-tooltip__glow w-animated-tooltip__glow--emerald"
                aria-hidden="true"
              />
              <span
                class="w-animated-tooltip__glow w-animated-tooltip__glow--sky"
                aria-hidden="true"
              />
            </template>
            <slot name="tooltip" :item="item" :index="index" :active="isActive(index)">
              <div class="w-animated-tooltip__name">{{ item.name }}</div>
              <div v-if="item.designation" class="w-animated-tooltip__designation">
                {{ item.designation }}
              </div>
            </slot>
          </div>
        </template>
      </Tooltip>
    </li>
  </ul>
</template>
