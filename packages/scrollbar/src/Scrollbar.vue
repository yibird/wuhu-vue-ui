<script setup lang="ts">
import {
  computed,
  nextTick,
  onActivated,
  onBeforeUnmount,
  onMounted,
  ref,
  useAttrs,
  watch,
  type CSSProperties,
} from 'vue'
import type { ScrollbarDirection, ScrollbarProps, ScrollbarScrollEvent } from './types'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ScrollbarProps>(), {
  height: '',
  maxHeight: '',
  noresize: false,
  always: false,
})

const attrs = useAttrs()

/**
 * Attributes that describe the focusable scroll region belong on the inner
 * wrap, not on the outer presentational root. Class/style and data attributes
 * stay on the root so consumer styling and test hooks keep working.
 */
function isWrapAttribute(key: string): boolean {
  return (
    key === 'id' ||
    key === 'role' ||
    key === 'tabindex' ||
    key === 'title' ||
    key.startsWith('aria-')
  )
}

const rootAttrs = computed(() => {
  const result: Record<string, unknown> = {}
  for (const key in attrs) {
    if (!isWrapAttribute(key)) result[key] = attrs[key]
  }
  return result
})

const wrapAttrs = computed(() => {
  const result: Record<string, unknown> = {}
  for (const key in attrs) {
    if (isWrapAttribute(key)) result[key] = attrs[key]
  }
  return result
})

const emit = defineEmits<{
  scroll: [event: ScrollbarScrollEvent]
  end: [direction: ScrollbarDirection]
}>()

/** Distance between the bar edge and the thumb, in pixels. */
const GAP = 4
/** Minimum thumb length in pixels. */
const MIN_THUMB_SIZE = 20
/** Gap between the two bars where they meet at the corner, in pixels. */
const CORNER_GAP = 2

interface BarInfo {
  offset: 'offsetWidth' | 'offsetHeight'
  scroll: 'scrollLeft' | 'scrollTop'
  scrollSize: 'scrollWidth' | 'scrollHeight'
  client: 'clientX' | 'clientY'
  direction: 'left' | 'top'
}

const BAR_MAP: Record<'horizontal' | 'vertical', BarInfo> = {
  horizontal: {
    offset: 'offsetWidth',
    scroll: 'scrollLeft',
    scrollSize: 'scrollWidth',
    client: 'clientX',
    direction: 'left',
  },
  vertical: {
    offset: 'offsetHeight',
    scroll: 'scrollTop',
    scrollSize: 'scrollHeight',
    client: 'clientY',
    direction: 'top',
  },
}

const wrapRef = ref<HTMLDivElement>()
const viewRef = ref<HTMLElement>()
const horizontalBarRef = ref<HTMLDivElement>()
const horizontalThumbRef = ref<HTMLDivElement>()
const verticalBarRef = ref<HTMLDivElement>()
const verticalThumbRef = ref<HTMLDivElement>()

const moveX = ref(0)
const moveY = ref(0)
const sizeWidth = ref('')
const sizeHeight = ref('')
const visibleX = ref(false)
const visibleY = ref(false)
const hasBothAxes = ref(false)
const dragging = ref<'X' | 'Y' | null>(null)

interface DragMetrics {
  axis: 'X' | 'Y'
  info: BarInfo
  barStart: number
  maxThumbOffset: number
  maxScroll: number
  pointerOffsetInThumb: number
}

let cursorDown = false
let cursorLeave = false
let cursorInside = false
let dragMetrics: DragMetrics | null = null
let dragRaf = 0
let pendingDragClient: number | null = null

let resizeObserver: ResizeObserver | undefined
let wrapScrollTop = 0
let wrapScrollLeft = 0
let barRaf = 0
let thumbSizeX = 0
let thumbSizeY = 0

/**
 * Scroll events can fire more than once per frame. Coalesce the visual bar
 * position into one update per frame while keeping `scroll`/`end` events
 * synchronous.
 */
function scheduleBarScroll() {
  if (typeof requestAnimationFrame !== 'function') {
    if (wrapRef.value) handleBarScroll(wrapRef.value)
    return
  }
  if (barRaf) return
  barRaf = requestAnimationFrame(() => {
    barRaf = 0
    if (wrapRef.value) handleBarScroll(wrapRef.value)
  })
}

function cancelBarScroll() {
  if (!barRaf) return
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(barRaf)
  barRaf = 0
}

/** Tracks which edge already reported `end` so one visit emits once. */
const endState: Record<ScrollbarDirection, boolean> = {
  bottom: false,
  top: false,
  right: false,
  left: false,
}

const OPPOSITE_DIRECTION: Record<ScrollbarDirection, ScrollbarDirection> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left',
}

const addUnit = (value: string | number | undefined) => {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value === 'number') return Number.isFinite(value) ? `${value}px` : ''
  return value
}

const sizeStyle = computed<CSSProperties>(() => {
  const style: CSSProperties = {}
  const height = addUnit(props.height)
  const maxHeight = addUnit(props.maxHeight)
  if (height) style.height = height
  if (maxHeight) style.maxHeight = maxHeight
  return style
})

const mergedWrapStyle = computed(() => [props.styles?.wrap, sizeStyle.value])

const mergedWrapClass = computed(() => [
  props.classes?.wrap,
  'w-scrollbar__wrap',
  'w-scrollbar__wrap--hidden-default',
])

const verticalThumbStyle = computed<CSSProperties>(() => ({
  height: sizeHeight.value,
  transform: `translateY(${moveY.value}%)`,
}))

const horizontalThumbStyle = computed<CSSProperties>(() => ({
  width: sizeWidth.value,
  transform: `translateX(${moveX.value}%)`,
}))

function barElement(axis: 'X' | 'Y') {
  return axis === 'X' ? horizontalBarRef.value : verticalBarRef.value
}

function thumbElement(axis: 'X' | 'Y') {
  return axis === 'X' ? horizontalThumbRef.value : verticalThumbRef.value
}

function barInfo(axis: 'X' | 'Y') {
  return axis === 'X' ? BAR_MAP.horizontal : BAR_MAP.vertical
}

function effectiveClientSize(wrap: HTMLDivElement, axis: 'X' | 'Y') {
  const client = axis === 'Y' ? wrap.clientHeight : wrap.clientWidth
  return client || (axis === 'Y' ? wrap.offsetHeight : wrap.offsetWidth)
}

/**
 * Fallback usable track length when the bar has not been laid out yet (e.g. jsdom).
 * Prefer the rendered `bar[info.offset]` whenever it is non-zero so render,
 * track-click, and drag math share one exact length.
 */
function trackLength(axis: 'X' | 'Y') {
  const wrap = wrapRef.value
  if (!wrap) return 0

  const vertical = axis === 'Y'
  const base = (vertical ? wrap.offsetHeight : wrap.offsetWidth) - GAP
  if (!hasBothAxes.value) return Math.max(0, base)

  const perpendicular = vertical ? horizontalBarRef.value : verticalBarRef.value
  const thickness = perpendicular
    ? vertical
      ? perpendicular.offsetHeight
      : perpendicular.offsetWidth
    : 0
  return Math.max(0, base - thickness - CORNER_GAP)
}

function renderedBarLength(axis: 'X' | 'Y') {
  const bar = barElement(axis)
  const info = barInfo(axis)
  const measured = bar?.[info.offset] ?? 0
  return measured > 0 ? measured : trackLength(axis)
}

function computeThumbMove(scroll: number, maxScroll: number, barLen: number, thumbSize: number) {
  const maxThumbOffset = barLen - thumbSize
  if (maxScroll <= 0 || maxThumbOffset <= 0 || thumbSize <= 0) return 0
  const clampedScroll = Math.min(maxScroll, Math.max(0, scroll))
  return (clampedScroll / maxScroll) * (maxThumbOffset / thumbSize) * 100
}

let cachedTrackHeight = 0
let cachedTrackWidth = 0

function handleBarScroll(wrap: HTMLDivElement) {
  const trackHeight = cachedTrackHeight || renderedBarLength('Y')
  const trackWidth = cachedTrackWidth || renderedBarLength('X')
  const maxScrollY = Math.max(0, wrap.scrollHeight - effectiveClientSize(wrap, 'Y'))
  const maxScrollX = Math.max(0, wrap.scrollWidth - effectiveClientSize(wrap, 'X'))

  moveY.value = computeThumbMove(wrap.scrollTop, maxScrollY, trackHeight, thumbSizeY)
  moveX.value = computeThumbMove(wrap.scrollLeft, maxScrollX, trackWidth, thumbSizeX)
}

function updateBar() {
  const wrap = wrapRef.value
  if (!wrap) return

  const prevBothAxes = hasBothAxes.value
  const clientHeight = effectiveClientSize(wrap, 'Y')
  const clientWidth = effectiveClientSize(wrap, 'X')
  const maxScrollY = Math.max(0, wrap.scrollHeight - clientHeight)
  const maxScrollX = Math.max(0, wrap.scrollWidth - clientWidth)
  hasBothAxes.value = maxScrollX > 0 && maxScrollY > 0

  const trackHeight = renderedBarLength('Y')
  const trackWidth = renderedBarLength('X')
  cachedTrackHeight = trackHeight
  cachedTrackWidth = trackWidth

  if (maxScrollY > 0 && trackHeight > 0 && wrap.scrollHeight > 0) {
    const originalHeight = (clientHeight / wrap.scrollHeight) * trackHeight
    const height = Math.min(trackHeight, Math.max(originalHeight, MIN_THUMB_SIZE))
    thumbSizeY = height < trackHeight ? height : 0
    sizeHeight.value = thumbSizeY > 0 ? `${thumbSizeY}px` : ''
  } else {
    thumbSizeY = 0
    sizeHeight.value = ''
  }

  if (maxScrollX > 0 && trackWidth > 0 && wrap.scrollWidth > 0) {
    const originalWidth = (clientWidth / wrap.scrollWidth) * trackWidth
    const width = Math.min(trackWidth, Math.max(originalWidth, MIN_THUMB_SIZE))
    thumbSizeX = width < trackWidth ? width : 0
    sizeWidth.value = thumbSizeX > 0 ? `${thumbSizeX}px` : ''
  } else {
    thumbSizeX = 0
    sizeWidth.value = ''
  }

  const canScrollY = maxScrollY > 0
  const canScrollX = maxScrollX > 0
  if (!canScrollY || wrap.scrollTop + clientHeight < wrap.scrollHeight - 1) {
    endState.bottom = false
  }
  if (!canScrollY || wrap.scrollTop > 0) {
    endState.top = false
  }
  if (!canScrollX || wrap.scrollLeft + clientWidth < wrap.scrollWidth - 1) {
    endState.right = false
  }
  if (!canScrollX || wrap.scrollLeft > 0) {
    endState.left = false
  }

  if (cursorInside) {
    syncBarVisibility()
  } else {
    if (!sizeWidth.value) visibleX.value = false
    if (!sizeHeight.value) visibleY.value = false
  }

  // Re-read rendered bar length once `.is-both-axes` class updates in DOM.
  if (prevBothAxes !== hasBothAxes.value) {
    nextTick(() => {
      if (wrapRef.value === wrap) updatePosition()
    })
  }
}

function syncBarVisibility() {
  visibleX.value = cursorInside && !!sizeWidth.value
  visibleY.value = cursorInside && !!sizeHeight.value
}

function updatePosition() {
  updateBar()
  if (wrapRef.value) handleBarScroll(wrapRef.value)
}

/** Emits `end` at most once per edge visit, independently per axis. */
function reportEdge(
  direction: ScrollbarDirection,
  arrivedStates: Record<ScrollbarDirection, boolean>,
) {
  const opposite = OPPOSITE_DIRECTION[direction]

  if (arrivedStates[direction]) {
    if (!endState[direction]) {
      endState[direction] = true
      emit('end', direction)
    }
  } else {
    endState[direction] = false
  }
  if (!arrivedStates[opposite]) endState[opposite] = false
}

function handleScroll() {
  const wrap = wrapRef.value
  if (!wrap) return

  scheduleBarScroll()

  const prevTop = wrapScrollTop
  const prevLeft = wrapScrollLeft
  wrapScrollTop = wrap.scrollTop
  wrapScrollLeft = wrap.scrollLeft

  const canScrollY = wrap.scrollHeight > wrap.clientHeight
  const canScrollX = wrap.scrollWidth > wrap.clientWidth
  const arrivedStates: Record<ScrollbarDirection, boolean> = {
    bottom: canScrollY && wrapScrollTop + wrap.clientHeight >= wrap.scrollHeight - 1,
    top: wrapScrollTop <= 0 && prevTop !== 0,
    right:
      canScrollX &&
      wrapScrollLeft + wrap.clientWidth >= wrap.scrollWidth - 1 &&
      prevLeft !== wrapScrollLeft,
    left: wrapScrollLeft <= 0 && prevLeft !== 0,
  }

  emit('scroll', {
    scrollTop: wrapScrollTop,
    scrollLeft: wrapScrollLeft,
  })

  // Each axis is evaluated on its own; a diagonal scroll can reach two edges
  // in one event and must report both.
  if (prevTop !== wrapScrollTop) {
    reportEdge(wrapScrollTop > prevTop ? 'bottom' : 'top', arrivedStates)
  }
  if (prevLeft !== wrapScrollLeft) {
    reportEdge(wrapScrollLeft > prevLeft ? 'right' : 'left', arrivedStates)
  }
}

function scrollTo(xCord: number, yCord?: number): void
function scrollTo(options: ScrollToOptions): void
function scrollTo(arg1: unknown, arg2?: number) {
  const wrap = wrapRef.value
  if (!wrap) return

  if (typeof arg1 === 'object' && arg1 !== null) {
    wrap.scrollTo(arg1 as ScrollToOptions)
  } else if (typeof arg1 === 'number') {
    wrap.scrollTo(arg1, arg2 ?? 0)
  }
}

function setScrollTop(value: number) {
  if (wrapRef.value) wrapRef.value.scrollTop = value
}

function setScrollLeft(value: number) {
  if (wrapRef.value) wrapRef.value.scrollLeft = value
}

function handleTrackMouseDown(axis: 'X' | 'Y', event: MouseEvent) {
  if (event.ctrlKey || event.button !== 0) return
  const wrap = wrapRef.value
  const bar = barElement(axis)
  const thumb = thumbElement(axis)
  if (!wrap || !bar || !thumb) return

  const info = barInfo(axis)
  const barLen = bar[info.offset]
  const thumbSize = thumb[info.offset]
  const maxThumbOffset = barLen - thumbSize
  const maxScroll = wrap[info.scrollSize] - effectiveClientSize(wrap, axis)
  if (barLen <= 0 || maxThumbOffset <= 0 || maxScroll <= 0) return

  const offset = event[info.client] - bar.getBoundingClientRect()[info.direction]
  const targetThumbOffset = Math.min(maxThumbOffset, Math.max(0, offset - thumbSize / 2))
  wrap[info.scroll] = (targetThumbOffset / maxThumbOffset) * maxScroll
}

function handleThumbMouseDown(axis: 'X' | 'Y', event: MouseEvent) {
  event.stopPropagation()
  if (event.ctrlKey || event.button !== 0) return

  window.getSelection()?.removeAllRanges()
  startDrag(axis, event)
}

function cancelDragRaf() {
  if (!dragRaf) return
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(dragRaf)
  dragRaf = 0
}

function startDrag(axis: 'X' | 'Y', event: MouseEvent) {
  const wrap = wrapRef.value
  const bar = barElement(axis)
  const thumb = thumbElement(axis)
  if (!wrap || !bar || !thumb) return

  const info = barInfo(axis)
  const barLen = bar[info.offset]
  const thumbSize = thumb[info.offset]
  dragMetrics = {
    axis,
    info,
    barStart: bar.getBoundingClientRect()[info.direction],
    maxThumbOffset: barLen - thumbSize,
    maxScroll: wrap[info.scrollSize] - effectiveClientSize(wrap, axis),
    pointerOffsetInThumb: event[info.client] - thumb.getBoundingClientRect()[info.direction],
  }
  pendingDragClient = null
  cursorDown = true
  dragging.value = axis

  document.addEventListener('mousemove', handleDocumentMouseMove)
  document.addEventListener('mouseup', handleDocumentMouseUp)
  document.addEventListener('selectstart', preventSelection)
  window.addEventListener('blur', handleDocumentMouseUp)
  document.addEventListener('visibilitychange', handleVisibilityChange)
}

function handleVisibilityChange() {
  if (document.visibilityState === 'hidden') handleDocumentMouseUp()
}

function preventSelection(event: Event) {
  event.preventDefault()
}

function removeDragListeners() {
  document.removeEventListener('mousemove', handleDocumentMouseMove)
  document.removeEventListener('mouseup', handleDocumentMouseUp)
  document.removeEventListener('selectstart', preventSelection)
  window.removeEventListener('blur', handleDocumentMouseUp)
  document.removeEventListener('visibilitychange', handleVisibilityChange)
}

function flushDragScroll() {
  dragRaf = 0
  const metrics = dragMetrics
  const wrap = wrapRef.value
  if (!cursorDown || !metrics || !wrap || pendingDragClient === null) return
  if (metrics.maxThumbOffset <= 0 || metrics.maxScroll <= 0) return

  const desiredThumbOffset = pendingDragClient - metrics.barStart - metrics.pointerOffsetInThumb
  const clampedThumbOffset = Math.min(metrics.maxThumbOffset, Math.max(0, desiredThumbOffset))
  wrap[metrics.info.scroll] = (clampedThumbOffset / metrics.maxThumbOffset) * metrics.maxScroll
}

function handleDocumentMouseMove(event: MouseEvent) {
  if (!cursorDown || !dragMetrics) return

  pendingDragClient = event[dragMetrics.info.client]
  if (typeof requestAnimationFrame !== 'function') {
    flushDragScroll()
    return
  }
  if (!dragRaf) {
    dragRaf = requestAnimationFrame(flushDragScroll)
  }
}

function handleDocumentMouseUp() {
  cancelDragRaf()
  pendingDragClient = null
  dragMetrics = null
  cursorDown = false
  dragging.value = null

  removeDragListeners()

  if (cursorLeave) {
    visibleX.value = false
    visibleY.value = false
  }
}

function handleRootMouseEnter() {
  cursorInside = true
  cursorLeave = false
  syncBarVisibility()
}

function handleRootMouseLeave() {
  cursorInside = false
  cursorLeave = true
  visibleX.value = cursorDown && !!sizeWidth.value
  visibleY.value = cursorDown && !!sizeHeight.value
}

function stopResizeObservers() {
  resizeObserver?.disconnect()
  resizeObserver = undefined
  if (typeof window !== 'undefined') window.removeEventListener('resize', updatePosition)
}

function startResizeObservers() {
  if (typeof window === 'undefined') return
  stopResizeObservers()
  if (props.noresize) return

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(updatePosition)
    // One observer can watch both nodes; the scrollbar depends on the viewport
    // and the content size, and either can change independently.
    const observeNode = (node: Element | undefined) => {
      if (!node || !resizeObserver) return
      try {
        resizeObserver.observe(node, { box: 'border-box' })
      } catch {
        resizeObserver.observe(node)
      }
    }
    observeNode(viewRef.value)
    observeNode(wrapRef.value)
  } else {
    // Only fall back to window resize when ResizeObserver is unavailable.
    window.addEventListener('resize', updatePosition)
  }
}

watch(
  () => props.noresize,
  () => {
    startResizeObservers()
    nextTick(updatePosition)
  },
)

watch([() => props.height, () => props.maxHeight], () => {
  nextTick(updatePosition)
})

onMounted(() => {
  startResizeObservers()
  nextTick(updatePosition)
})

onActivated(() => {
  const wrap = wrapRef.value
  if (!wrap) return
  wrap.scrollTop = wrapScrollTop
  wrap.scrollLeft = wrapScrollLeft
  updatePosition()
})

onBeforeUnmount(() => {
  stopResizeObservers()
  cancelBarScroll()
  cancelDragRaf()
  dragMetrics = null
  pendingDragClient = null
  removeDragListeners()
})

defineExpose({
  /** The scrollable wrapper element. */
  wrapRef,
  /** Recalculate thumb sizes and positions. */
  updatePosition,
  /** Scroll to coordinates or a ScrollToOptions object. */
  scrollTo,
  /** Set the vertical scroll position. */
  setScrollTop,
  /** Set the horizontal scroll position. */
  setScrollLeft,
  /** Synchronise scrollbar state with the current scroll position. */
  handleScroll,
})
</script>

<template>
  <div
    class="w-scrollbar"
    :class="{ 'is-both-axes': hasBothAxes }"
    :style="sizeStyle"
    v-bind="rootAttrs"
    @mouseenter="handleRootMouseEnter"
    @mouseleave="handleRootMouseLeave"
  >
    <div
      ref="wrapRef"
      :class="mergedWrapClass"
      :style="mergedWrapStyle"
      tabindex="0"
      v-bind="wrapAttrs"
      @scroll="handleScroll"
    >
      <div
        ref="viewRef"
        class="w-scrollbar__view"
        :class="props.classes?.view"
        :style="props.styles?.view"
      >
        <slot />
      </div>
    </div>

    <div
      ref="horizontalBarRef"
      class="w-scrollbar__bar is-horizontal"
      :class="{ 'is-scrollable': Boolean(sizeWidth) }"
      aria-hidden="true"
      @mousedown="handleTrackMouseDown('X', $event)"
    >
      <div
        ref="horizontalThumbRef"
        class="w-scrollbar__thumb"
        aria-hidden="true"
        :class="[
          props.classes?.thumb,
          {
            'is-dragging': dragging === 'X',
            'is-visible': (props.always && Boolean(sizeWidth)) || visibleX,
          },
        ]"
        :style="[horizontalThumbStyle, props.styles?.thumb]"
        @mousedown="handleThumbMouseDown('X', $event)"
        @click.stop
      />
    </div>

    <div
      ref="verticalBarRef"
      class="w-scrollbar__bar is-vertical"
      :class="{ 'is-scrollable': Boolean(sizeHeight) }"
      aria-hidden="true"
      @mousedown="handleTrackMouseDown('Y', $event)"
    >
      <div
        ref="verticalThumbRef"
        class="w-scrollbar__thumb"
        aria-hidden="true"
        :class="[
          props.classes?.thumb,
          {
            'is-dragging': dragging === 'Y',
            'is-visible': (props.always && Boolean(sizeHeight)) || visibleY,
          },
        ]"
        :style="[verticalThumbStyle, props.styles?.thumb]"
        @mousedown="handleThumbMouseDown('Y', $event)"
        @click.stop
      />
    </div>
  </div>
</template>
