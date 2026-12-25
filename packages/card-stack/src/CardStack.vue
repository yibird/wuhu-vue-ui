<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  shallowRef,
  watch,
  type CSSProperties,
} from 'vue'
import type {
  CardStackEmits,
  CardStackExpose,
  CardStackItem,
  CardStackProps,
  CardStackSlots,
} from './types'

const props = withDefaults(defineProps<CardStackProps>(), {
  offset: 10,
  scaleFactor: 0.06,
  interval: 5000,
  width: 384,
  height: 240,
  autoplay: true,
  pauseOnHover: true,
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<CardStackEmits>()
defineSlots<CardStackSlots>()

interface StackEntry {
  key: string
  item: CardStackItem
}

const rootRef = shallowRef<HTMLElement | null>(null)
const entries = shallowRef<StackEntry[]>([])
const isTransitioning = shallowRef(false)

let timer: ReturnType<typeof setInterval> | undefined
let transitionTimer: ReturnType<typeof setTimeout> | undefined
let isHovered = false
let isFocused = false
let manualPaused = false
let prefersReducedMotion = false
let reducedMotionQuery: MediaQueryList | undefined
let mounted = false
let lastSourceKeys: string[] = []

function sameKeyOrder(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function toCssUnit(value: number | string, fallback: string): string {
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

function buildEntries(items: CardStackItem[]): StackEntry[] {
  return items.map((item, index) => ({
    key: String(item.id ?? `${index}-${item.name}`),
    item,
  }))
}

const safeOffset = computed(() => (Number.isFinite(props.offset) ? Math.max(0, props.offset) : 10))
const safeScaleFactor = computed(() =>
  Number.isFinite(props.scaleFactor) ? Math.max(0, props.scaleFactor) : 0.06,
)
const safeInterval = computed(() =>
  Number.isFinite(props.interval) ? Math.max(500, props.interval) : 5000,
)

const rootStyle = computed<CSSProperties>(() => ({
  width: toCssUnit(props.width, '384px'),
  height: toCssUnit(props.height, '240px'),
  '--w-card-stack-headroom': `${Math.max(0, entries.value.length - 1) * safeOffset.value}px`,
}))

function cardStyle(index: number): CSSProperties {
  return {
    transform: `translate3d(0, ${-index * safeOffset.value}px, 0) scale(${Math.max(0.4, 1 - index * safeScaleFactor.value)})`,
    opacity: Math.max(0.4, 1 - index * 0.08),
    zIndex: entries.value.length - index,
  }
}

function isActive(index: number): boolean {
  return index === 0
}

function clearTransitionTimer() {
  if (transitionTimer !== undefined) {
    clearTimeout(transitionTimer)
    transitionTimer = undefined
  }
}

function next() {
  if (entries.value.length < 2) return

  const current = entries.value
  const last = current[current.length - 1]
  if (!last) return

  let shouldRestoreFocus = false
  if (typeof document !== 'undefined') {
    const active = document.activeElement
    const frontCard = rootRef.value?.querySelector('.w-card-stack__card.is-active')
    if (active instanceof Node && frontCard?.contains(active)) {
      shouldRestoreFocus = true
      isFocused = false
    }
  }

  isTransitioning.value = true
  clearTransitionTimer()
  transitionTimer = setTimeout(() => {
    transitionTimer = undefined
    isTransitioning.value = false
  }, 480)

  entries.value = [last, ...current.slice(0, -1)]
  emit('change', last.item)

  if (shouldRestoreFocus) {
    void nextTick(() => {
      const nextFront = rootRef.value?.querySelector<HTMLElement>('.w-card-stack__card.is-active')
      if (!nextFront) return
      const focusable = nextFront.querySelector<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (focusable) {
        focusable.focus({ preventScroll: true })
      } else {
        if (!nextFront.hasAttribute('tabindex')) {
          nextFront.setAttribute('tabindex', '-1')
        }
        nextFront.focus({ preventScroll: true })
      }
    })
  }
}

function canAutoplay(): boolean {
  return (
    mounted &&
    props.autoplay &&
    entries.value.length > 1 &&
    !manualPaused &&
    !prefersReducedMotion &&
    !(props.pauseOnHover && (isHovered || isFocused))
  )
}

function stopTimer() {
  if (timer !== undefined) {
    clearInterval(timer)
    timer = undefined
  }
}

function startTimer() {
  stopTimer()
  if (typeof window === 'undefined' || !canAutoplay()) return
  timer = setInterval(next, safeInterval.value)
}

function pause() {
  manualPaused = true
  stopTimer()
}

function resume() {
  manualPaused = false
  startTimer()
}

function handlePointerEnter() {
  isHovered = true
  if (props.pauseOnHover) stopTimer()
}

function handlePointerLeave() {
  isHovered = false
  startTimer()
}

function handleFocusIn() {
  isFocused = true
  if (props.pauseOnHover) stopTimer()
}

function handleFocusOut(event: FocusEvent) {
  const target = event.relatedTarget
  if (target instanceof Node && rootRef.value?.contains(target)) return
  isFocused = false
  startTimer()
}

function handleReducedMotionChange(event: MediaQueryListEvent) {
  prefersReducedMotion = event.matches
  startTimer()
}

watch(
  () => [...props.items],
  (items) => {
    const nextEntries = buildEntries(items)
    const nextKeys = nextEntries.map((entry) => entry.key)
    if (entries.value.length > 0 && sameKeyOrder(lastSourceKeys, nextKeys)) {
      const byKey = new Map(nextEntries.map((entry) => [entry.key, entry.item]))
      entries.value = entries.value.map((entry) => {
        const updated = byKey.get(entry.key)
        return updated ? { key: entry.key, item: updated } : entry
      })
      return
    }
    lastSourceKeys = nextKeys
    entries.value = nextEntries
    startTimer()
  },
  { immediate: true },
)

watch(
  () => [props.autoplay, props.interval, props.pauseOnHover],
  () => {
    startTimer()
  },
)

onMounted(() => {
  mounted = true
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    prefersReducedMotion = reducedMotionQuery.matches
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleReducedMotionChange)
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(handleReducedMotionChange)
    }
  }
  startTimer()
})

onBeforeUnmount(() => {
  mounted = false
  if (reducedMotionQuery) {
    if (typeof reducedMotionQuery.removeEventListener === 'function') {
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange)
    } else if (typeof reducedMotionQuery.removeListener === 'function') {
      reducedMotionQuery.removeListener(handleReducedMotionChange)
    }
    reducedMotionQuery = undefined
  }
  stopTimer()
  clearTransitionTimer()
})

defineExpose<CardStackExpose>({
  next,
  pause,
  resume,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-card-stack"
    :class="props.classes?.root"
    :style="[rootStyle, props.styles?.root]"
    role="group"
    aria-label="卡片堆叠"
    @pointerenter="handlePointerEnter"
    @pointerleave="handlePointerLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <article
      v-for="(entry, index) in entries"
      :key="entry.key"
      class="w-card-stack__card"
      :class="[
        props.classes?.card,
        { 'is-active': isActive(index), 'is-transitioning': isTransitioning },
      ]"
      :style="[cardStyle(index), props.styles?.card]"
      :aria-hidden="isActive(index) ? undefined : 'true'"
      :inert="!isActive(index) || undefined"
    >
      <slot name="card" :item="entry.item" :index="index" :active="isActive(index)">
        <p v-if="entry.item.content" class="w-card-stack__content">{{ entry.item.content }}</p>
        <footer class="w-card-stack__author">
          <strong class="w-card-stack__name">{{ entry.item.name }}</strong>
          <span v-if="entry.item.designation" class="w-card-stack__designation">
            {{ entry.item.designation }}
          </span>
        </footer>
      </slot>
    </article>
  </div>
</template>
