<script setup lang="ts">
import { useControllableState, usePointerDrag, useResize } from '@wuhu-vue-ui/core'
import { computed, onBeforeUnmount, reactive, readonly, ref, shallowRef, watch } from 'vue'
import type { ImageComparisonSliderProps, ImageComparisonSliderSlotProps } from './types'
import { useSliderPhysics } from './useSliderPhysics'

const props = withDefaults(defineProps<ImageComparisonSliderProps>(), {
  before: '',
  after: '',
  direction: 'horizontal',
  disabled: false,
  aspectRatio: '16 / 9',
  keyboardStep: 1,
})

const emit = defineEmits<{
  'update:value': [value: number]
  change: [value: number]
  dragstart: [value: number]
  dragend: [value: number]
  error: [side: 'before' | 'after', event: Event]
}>()

defineSlots<{
  before?: () => unknown
  after?: () => unknown
  handle?: (props: ImageComparisonSliderSlotProps) => unknown
}>()

/**
 * Pointer gestures that start on interactive slot content should not move the
 * divider or steal focus. `data-w-comparison-ignore` remains available for any
 * other custom element that needs to opt out.
 */
const IGNORE_POINTER_SELECTOR = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  '[role="button"]',
  '[contenteditable]',
  '[data-w-comparison-ignore]',
].join(',')

const rootRef = shallowRef<HTMLElement>()
const handleRef = shallowRef<HTMLElement>()
const fallbackRect = shallowRef<{ width: number; height: number } | null>(null)
const dragging = ref(false)
const imageErrors = reactive<Record<'before' | 'after', boolean>>({
  before: false,
  after: false,
})

const { width: containerWidth, height: containerHeight } = useResize(rootRef, {
  box: 'border-box',
})

function clamp(value: number): number {
  if (!Number.isFinite(value)) return 50
  return Math.min(100, Math.max(0, value))
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000
}

const { value: position, setValue: setPositionValue } = useControllableState({
  value: () => props.value,
  defaultValue: 50,
  normalize: (value) => round(clamp(value)),
  onChange: (next) => {
    emit('update:value', next)
    emit('change', next)
  },
})

let dragRect: DOMRect | null = null
let dragStartPosition = position.value
let dragPointerOffset = 0
let pointerMovedDuringDrag = false
let emittingFromFlick = false

const isHorizontal = computed(() => props.direction === 'horizontal')

function getMeasuredSize(): { width: number; height: number } {
  if (containerWidth.value > 0 && containerHeight.value > 0) {
    return { width: containerWidth.value, height: containerHeight.value }
  }
  const root = rootRef.value
  if (root && root.offsetWidth > 0 && root.offsetHeight > 0) {
    return { width: root.offsetWidth, height: root.offsetHeight }
  }
  if (fallbackRect.value && fallbackRect.value.width > 0 && fallbackRect.value.height > 0) {
    return fallbackRect.value
  }
  const rect = root?.getBoundingClientRect()
  if (rect && rect.width > 0 && rect.height > 0) {
    return { width: rect.width, height: rect.height }
  }
  return { width: 0, height: 0 }
}

const physics = useSliderPhysics({
  initialValue: position.value,
  getAxisSize: () => {
    const size = getMeasuredSize()
    return isHorizontal.value ? size.width : size.height
  },
  onFlickStep: (next) => {
    const expected = round(clamp(next))
    emittingFromFlick = true
    setPositionValue(next)
    emittingFromFlick = false
    if (Math.abs(position.value - expected) > 0.001) {
      physics.snapTo(position.value)
    }
  },
})

/**
 * The pointerdown rect is only valid while the page is still. Any scroll or
 * resize during the gesture invalidates it, so the next move measures again
 * instead of comparing viewport coordinates against a stale box.
 */
function invalidateDragRect() {
  dragRect = null
}

function trackGeometry() {
  if (typeof window === 'undefined') return
  window.addEventListener('scroll', invalidateDragRect, { capture: true, passive: true })
  window.addEventListener('resize', invalidateDragRect, { passive: true })
}

function untrackGeometry() {
  if (typeof window === 'undefined') return
  window.removeEventListener('scroll', invalidateDragRect, { capture: true })
  window.removeEventListener('resize', invalidateDragRect)
}

const displayPosition = computed(() => round(position.value))
const visualPosition = computed(() => round(physics.visualPosition.value))
const bendPx = computed(() => physics.bend.value)

const svgSize = computed(() => getMeasuredSize())
const hasCustomLine = computed(() => Boolean(props.classes?.line || props.styles?.line))
const isBent = computed(
  () =>
    !hasCustomLine.value &&
    Math.abs(bendPx.value) >= 0.05 &&
    svgSize.value.width > 0 &&
    svgSize.value.height > 0,
)

const slotProps = computed<ImageComparisonSliderSlotProps>(() => ({
  position: displayPosition.value,
  direction: props.direction,
}))

const rootStyle = computed(() => ({
  aspectRatio: String(props.aspectRatio),
  // Layers are absolutely positioned, so without an intrinsic aspect ratio the
  // root collapses to 0px. In `auto` mode the consumer owns the height, so
  // fill the container instead.
  ...(props.aspectRatio === 'auto' ? { height: '100%' } : {}),
}))

const curveGeometry = computed(() => {
  const { width: w, height: h } = svgSize.value
  const b = bendPx.value

  if (isHorizontal.value) {
    const x = (visualPosition.value / 100) * w
    const edge = x - b
    const ctrl = x + b
    const e = edge.toFixed(2)
    const c = ctrl.toFixed(2)
    const halfH = (h / 2).toFixed(2)
    const wf = w.toFixed(2)
    const hf = h.toFixed(2)

    return {
      viewBox: `0 0 ${wf} ${hf}`,
      dividerPath: `M ${e} 0 Q ${c} ${halfH} ${e} ${hf}`,
      beforeClip: `path("M 0 0 L ${e} 0 Q ${c} ${halfH} ${e} ${hf} L 0 ${hf} Z")`,
      afterClip: `path("M ${e} 0 L ${wf} 0 L ${wf} ${hf} L ${e} ${hf} Q ${c} ${halfH} ${e} 0 Z")`,
    }
  }

  const y = (visualPosition.value / 100) * h
  const edge = y - b
  const ctrl = y + b
  const e = edge.toFixed(2)
  const c = ctrl.toFixed(2)
  const halfW = (w / 2).toFixed(2)
  const wf = w.toFixed(2)
  const hf = h.toFixed(2)

  return {
    viewBox: `0 0 ${wf} ${hf}`,
    dividerPath: `M 0 ${e} Q ${halfW} ${c} ${wf} ${e}`,
    beforeClip: `path("M 0 0 L ${wf} 0 L ${wf} ${e} Q ${halfW} ${c} 0 ${e} Z")`,
    afterClip: `path("M 0 ${e} Q ${halfW} ${c} ${wf} ${e} L ${wf} ${hf} L 0 ${hf} Z")`,
  }
})

const beforeClip = computed(() => {
  if (isBent.value) return curveGeometry.value.beforeClip
  if (isHorizontal.value) {
    return `inset(0 ${round(100 - visualPosition.value)}% 0 0)`
  }
  return `inset(0 0 ${round(100 - visualPosition.value)}% 0)`
})

const afterClip = computed(() => {
  if (isBent.value) return curveGeometry.value.afterClip
  if (isHorizontal.value) {
    return `inset(0 0 0 ${visualPosition.value}%)`
  }
  return `inset(${visualPosition.value}% 0 0 0)`
})

const handleStyle = computed(() =>
  isHorizontal.value
    ? { transform: `translate3d(${round(visualPosition.value - 50)}%, 0, 0)` }
    : { transform: `translate3d(0, ${round(visualPosition.value - 50)}%, 0)` },
)

const ariaOrientation = computed(() => (isHorizontal.value ? 'horizontal' : 'vertical'))

watch(
  () => props.before,
  () => {
    imageErrors.before = false
  },
)

watch(
  () => props.after,
  () => {
    imageErrors.after = false
  },
)

watch(
  position,
  (next) => {
    if (dragging.value || emittingFromFlick) return
    physics.glideTo(next, false)
  },
  { flush: 'sync' },
)

watch(
  () => props.direction,
  () => {
    physics.snapTo(position.value)
  },
)

// Disabling mid-drag must release the global pointer listeners immediately and
// report the gesture exactly once, like a pointer release.
watch(
  () => props.disabled,
  (disabled) => {
    if (!disabled) return
    physics.snapTo(position.value)
    if (!dragging.value) return
    stopDragging()
    emit('dragend', position.value)
  },
)

function handleImageError(side: 'before' | 'after', event: Event) {
  imageErrors[side] = true
  emit('error', side, event)
}

function setPosition(value: number) {
  setPositionValue(value)
}

function readPointerPercent(event: PointerEvent, rect = dragRect): number | undefined {
  const root = rootRef.value
  if (!root) return undefined

  let bounds = rect
  if (!bounds) {
    bounds = root.getBoundingClientRect()
    if (dragging.value) dragRect = bounds
  }
  if (!bounds || bounds.width === 0 || bounds.height === 0) return undefined

  const ratio = isHorizontal.value
    ? (event.clientX - bounds.left) / bounds.width
    : (event.clientY - bounds.top) / bounds.height

  return clamp(ratio * 100)
}

function handlePointerDown(event: PointerEvent) {
  if (dragging.value || props.disabled || event.button !== 0) return

  const target = event.target as Element | null
  if (target?.closest(IGNORE_POINTER_SELECTOR)) return

  const root = rootRef.value
  const rect = root?.getBoundingClientRect()
  if (!root || !rect || rect.width === 0 || rect.height === 0) return

  event.preventDefault()
  focusHandle()
  dragging.value = true
  pointerMovedDuringDrag = false
  dragRect = rect
  if (root.offsetWidth === 0 || root.offsetHeight === 0) {
    fallbackRect.value = { width: rect.width, height: rect.height }
  }
  dragStartPosition = position.value
  const pointerPercent = readPointerPercent(event, rect)
  dragPointerOffset = pointerPercent !== undefined ? dragStartPosition - pointerPercent : 0
  trackGeometry()

  physics.startDrag(dragStartPosition)
  drag.start(event)

  // Report the position before the pointer moves the divider.
  emit('dragstart', dragStartPosition)
}

function handlePointerMove(event: PointerEvent) {
  if (!dragging.value) return
  const raw = readPointerPercent(event)
  if (raw === undefined) return
  const next = clamp(raw + dragPointerOffset)
  pointerMovedDuringDrag = true
  setPosition(next)
  physics.moveDrag(position.value)
}

function handlePointerUp(event: PointerEvent) {
  if (!dragging.value) return

  if (pointerMovedDuringDrag) {
    const raw = readPointerPercent(event)
    if (raw !== undefined) {
      const next = clamp(raw + dragPointerOffset)
      if (Math.abs(next - position.value) > 0.01) {
        setPosition(next)
        physics.moveDrag(position.value)
      }
    }
  }

  physics.endDrag()
  stopDragging()
  emit('dragend', position.value)
}

function handlePointerCancel() {
  if (!dragging.value) return

  const restore = dragStartPosition
  setPosition(restore)
  physics.snapTo(restore)
  stopDragging()
  emit('dragend', position.value)
}

const drag = usePointerDrag({
  onMove: handlePointerMove,
  onEnd: handlePointerUp,
  onCancel: handlePointerCancel,
})

function stopDragging() {
  dragging.value = false
  pointerMovedDuringDrag = false
  dragPointerOffset = 0
  dragRect = null
  untrackGeometry()
  drag.stop()
}

function handleKeydown(event: KeyboardEvent) {
  if (props.disabled || event.target !== event.currentTarget) return

  const step =
    Number.isFinite(props.keyboardStep) && props.keyboardStep > 0
      ? Math.max(0.01, props.keyboardStep)
      : 1
  const largeStep = step * 10
  let next: number | undefined

  // Vertical sliders move the divider towards the top with the "up" keys, so
  // the numeric percentage decreases (the value is measured from the top).
  const keySteps: Record<string, number> = isHorizontal.value
    ? { ArrowLeft: -step, ArrowRight: step }
    : { ArrowUp: -step, ArrowDown: step }

  keySteps.PageUp = isHorizontal.value ? largeStep : -largeStep
  keySteps.PageDown = -keySteps.PageUp

  if (event.key in keySteps) {
    next = position.value + keySteps[event.key]!
  } else if (event.key === 'Home') {
    next = 0
  } else if (event.key === 'End') {
    next = 100
  }

  if (next === undefined) return

  event.preventDefault()
  setPosition(next)
}

function focusHandle() {
  handleRef.value?.focus({ preventScroll: true })
}

onBeforeUnmount(() => {
  stopDragging()
  physics.stop()
})

defineExpose({
  position: readonly(position),
  setPosition,
  focus: focusHandle,
})
</script>

<template>
  <div
    ref="rootRef"
    class="w-img-comparison-slider"
    :class="[
      `w-img-comparison-slider--${direction}`,
      {
        'is-dragging': dragging,
        'is-bent': isBent,
        'is-disabled': disabled,
      },
      classes?.root,
    ]"
    :style="[rootStyle, styles?.root]"
  >
    <div
      class="w-img-comparison-slider__layer w-img-comparison-slider__layer--before"
      :class="[{ 'has-image-error': imageErrors.before }, classes?.before]"
      :style="[styles?.before, { clipPath: beforeClip }]"
    >
      <slot name="before">
        <img
          v-if="before && !imageErrors.before"
          :src="before"
          alt=""
          :class="classes?.image"
          :style="styles?.image"
          draggable="false"
          loading="lazy"
          @error="handleImageError('before', $event)"
        />
      </slot>
    </div>

    <div
      class="w-img-comparison-slider__layer w-img-comparison-slider__layer--after"
      :class="[{ 'has-image-error': imageErrors.after }, classes?.after]"
      :style="[styles?.after, { clipPath: afterClip }]"
    >
      <slot name="after">
        <img
          v-if="after && !imageErrors.after"
          :src="after"
          alt=""
          :class="classes?.image"
          :style="styles?.image"
          draggable="false"
          loading="lazy"
          @error="handleImageError('after', $event)"
        />
      </slot>
    </div>

    <svg
      v-if="isBent"
      class="w-img-comparison-slider__curve"
      :viewBox="curveGeometry.viewBox"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path class="w-img-comparison-slider__curve-glow" :d="curveGeometry.dividerPath" />
      <path class="w-img-comparison-slider__curve-outline" :d="curveGeometry.dividerPath" />
      <path class="w-img-comparison-slider__curve-stroke" :d="curveGeometry.dividerPath" />
    </svg>

    <div
      ref="handleRef"
      class="w-img-comparison-slider__handle"
      :class="classes?.handle"
      :style="[styles?.handle, handleStyle]"
      role="slider"
      aria-label="图片对比滑块"
      :tabindex="disabled ? -1 : 0"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="displayPosition"
      :aria-valuetext="`${displayPosition}%`"
      :aria-orientation="ariaOrientation"
      :aria-disabled="disabled"
      @pointerdown="handlePointerDown"
      @keydown="handleKeydown"
    >
      <span
        class="w-img-comparison-slider__line"
        :class="classes?.line"
        :style="styles?.line"
        aria-hidden="true"
      />
      <span class="w-img-comparison-slider__knob" :class="classes?.knob" :style="styles?.knob">
        <slot name="handle" v-bind="slotProps">
          <svg viewBox="0 0 16 10" fill="none" aria-hidden="true">
            <path
              class="w-img-comparison-slider__arrow w-img-comparison-slider__arrow--prev"
              d="M5 1 1 5l4 4"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              class="w-img-comparison-slider__arrow w-img-comparison-slider__arrow--next"
              d="M11 1l4 4-4 4"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </slot>
      </span>
    </div>
  </div>
</template>
