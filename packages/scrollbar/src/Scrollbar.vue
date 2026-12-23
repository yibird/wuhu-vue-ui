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
const ratioX = ref(1)
const ratioY = ref(1)
const visibleX = ref(false)
const visibleY = ref(false)
const hasBothAxes = ref(false)
const dragging = ref<'X' | 'Y' | null>(null)

let cursorDown = false
let cursorLeave = false
let cursorInside = false
let draggingAxis: 'X' | 'Y' | null = null
const thumbState: Partial<Record<'X' | 'Y', number>> = {}

let resizeObserver: ResizeObserver | undefined
let wrapScrollTop = 0
let wrapScrollLeft = 0
let barRaf = 0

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

function ratio(axis: 'X' | 'Y') {
  return axis === 'X' ? ratioX.value : ratioY.value
}

/**
 * Usable track length. When both axes scroll, each bar is shortened at the
 * corner so the two bars do not overlap; the thumb math must use the same
 * length or the thumb would run past the rounded bar end.
 */
function trackLength(axis: 'X' | 'Y') {
  const wrap = wrapRef.value
  if (!wrap) return 0

  const vertical = axis === 'Y'
  const base = (vertical ? wrap.offsetHeight : wrap.offsetWidth) - GAP
  if (!hasBothAxes.value) return base

  const perpendicular = vertical ? horizontalBarRef.value : verticalBarRef.value
  const thickness = perpendicular
    ? vertical
      ? perpendicular.offsetHeight
      : perpendicular.offsetWidth
    : 0
  return Math.max(0, base - thickness - CORNER_GAP)
}

let cachedTrackHeight = 0
let cachedTrackWidth = 0

function handleBarScroll(wrap: HTMLDivElement) {
  const trackHeight = cachedTrackHeight || trackLength('Y')
  const trackWidth = cachedTrackWidth || trackLength('X')

  moveY.value = trackHeight ? ((wrap.scrollTop * 100) / trackHeight) * ratioY.value : 0
  moveX.value = trackWidth ? ((wrap.scrollLeft * 100) / trackWidth) * ratioX.value : 0
}

function updateBar() {
  const wrap = wrapRef.value
  if (!wrap) return

  hasBothAxes.value = wrap.scrollWidth > wrap.clientWidth && wrap.scrollHeight > wrap.clientHeight

  const trackHeight = trackLength('Y')
  const trackWidth = trackLength('X')
  cachedTrackHeight = trackHeight
  cachedTrackWidth = trackWidth

  if (trackHeight > 0 && wrap.scrollHeight > 0) {
    const originalHeight = trackHeight ** 2 / wrap.scrollHeight
    const height = Math.max(originalHeight, MIN_THUMB_SIZE)
    const rawRatioY =
      originalHeight / (trackHeight - originalHeight) / (height / (trackHeight - height))
    ratioY.value = Number.isFinite(rawRatioY) && rawRatioY > 0 ? rawRatioY : 1
    sizeHeight.value = height + GAP < trackHeight ? `${height}px` : ''
  } else {
    ratioY.value = 1
    sizeHeight.value = ''
  }

  if (trackWidth > 0 && wrap.scrollWidth > 0) {
    const originalWidth = trackWidth ** 2 / wrap.scrollWidth
    const width = Math.max(originalWidth, MIN_THUMB_SIZE)
    const rawRatioX = originalWidth / (trackWidth - originalWidth) / (width / (trackWidth - width))
    ratioX.value = Number.isFinite(rawRatioX) && rawRatioX > 0 ? rawRatioX : 1
    sizeWidth.value = width + GAP < trackWidth ? `${width}px` : ''
  } else {
    ratioX.value = 1
    sizeWidth.value = ''
  }

  const canScrollY = wrap.scrollHeight > wrap.clientHeight
  const canScrollX = wrap.scrollWidth > wrap.clientWidth
  if (!canScrollY || wrap.scrollTop + wrap.clientHeight < wrap.scrollHeight - 1) {
    endState.bottom = false
  }
  if (!canScrollY || wrap.scrollTop > 0) {
    endState.top = false
  }
  if (!canScrollX || wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 1) {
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
  const offset = Math.abs(bar.getBoundingClientRect()[info.direction] - event[info.client])
  const thumbHalf = thumb[info.offset] / 2
  const offsetRatio =
    bar[info.offset] ** 2 / wrap[info.scrollSize] / ratio(axis) / thumb[info.offset]
  const thumbPositionPercentage = ((offset - thumbHalf) * 100 * offsetRatio) / bar[info.offset]

  if (!Number.isFinite(thumbPositionPercentage)) return
  wrap[info.scroll] = (thumbPositionPercentage * wrap[info.scrollSize]) / 100
}

function handleThumbMouseDown(axis: 'X' | 'Y', event: MouseEvent) {
  event.stopPropagation()
  if (event.ctrlKey || event.button !== 0) return

  window.getSelection()?.removeAllRanges()
  startDrag(axis)

  const thumb = thumbElement(axis)
  if (!thumb) return

  const info = barInfo(axis)
  thumbState[axis] =
    thumb[info.offset] - (event[info.client] - thumb.getBoundingClientRect()[info.direction])
}

function startDrag(axis: 'X' | 'Y') {
  const wrap = wrapRef.value
  if (!wrap) return

  cursorDown = true
  draggingAxis = axis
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

function handleDocumentMouseMove(event: MouseEvent) {
  if (!cursorDown || !draggingAxis) return

  const axis = draggingAxis
  const wrap = wrapRef.value
  const bar = barElement(axis)
  const thumb = thumbElement(axis)
  if (!wrap || !bar || !thumb) return

  const prevPage = thumbState[axis]
  if (prevPage === undefined) return

  const info = barInfo(axis)
  const offset = (bar.getBoundingClientRect()[info.direction] - event[info.client]) * -1
  const thumbClickPosition = thumb[info.offset] - prevPage
  const offsetRatio =
    bar[info.offset] ** 2 / wrap[info.scrollSize] / ratio(axis) / thumb[info.offset]
  const thumbPositionPercentage =
    ((offset - thumbClickPosition) * 100 * offsetRatio) / bar[info.offset]

  if (!Number.isFinite(thumbPositionPercentage)) return
  wrap[info.scroll] = (thumbPositionPercentage * wrap[info.scrollSize]) / 100
}

function handleDocumentMouseUp() {
  const axis = draggingAxis
  cursorDown = false
  draggingAxis = null
  dragging.value = null
  if (axis) thumbState[axis] = undefined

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
