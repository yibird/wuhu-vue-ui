<script setup lang="ts">
import {
  TransitionGroup,
  computed,
  h,
  onBeforeUnmount,
  onBeforeUpdate,
  onUpdated,
  ref,
  useAttrs,
  watch,
  type CSSProperties,
  type VNode,
} from 'vue'
import { buildSpringLinearEasing, resolveSpringConfig } from './spring'
import type { MotionGroupProps } from './types'
import { useSpringLayout } from './useSpringLayout'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<MotionGroupProps>(), {
  animation: 'fade',
  direction: 'vertical',
  tag: 'div',
  appear: false,
  duration: 260,
  moveDuration: undefined,
  spring: undefined,
  absoluteLeave: true,
  disabled: false,
})

const attrs = useAttrs()
const slots = defineSlots<{
  default?: () => VNode[]
}>()
const groupRef = ref<{ $el?: unknown } | null>(null)

const forwardedAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

const transitionName = computed(() => `w-motion-${props.animation}`)
const springConfig = computed(() => resolveSpringConfig(props.spring, props.moveDuration))
const isSpringActive = computed(() => !props.disabled && springConfig.value !== null)
const springLinear = computed(() =>
  springConfig.value ? buildSpringLinearEasing(springConfig.value) : null,
)

const rootClasses = computed(() => [
  'w-motion-group',
  `w-motion-group--${props.animation}`,
  `w-motion-group--${props.direction}`,
  {
    'w-motion-group--spring': isSpringActive.value,
    'w-motion-group--absolute-leave': props.absoluteLeave,
    'w-motion-group--disabled': props.disabled,
  },
])

const rootStyle = computed<CSSProperties>(() => {
  const duration = Math.max(0, props.duration)
  const moveDuration = Math.max(0, props.moveDuration ?? duration)
  const style: Record<string, string> = {
    '--w-motion-duration': `${duration}ms`,
    // Vue's TransitionGroup ignores the `css` flag for FLIP moves: it decides
    // whether to run a move by measuring the computed transition. A zero
    // duration disables the move without changing the documented duration
    // props, so toggling `disabled` back restores the animation.
    '--w-motion-move-duration': `${props.disabled ? 0 : moveDuration}ms`,
  }

  if (isSpringActive.value && springLinear.value) {
    const springDuration =
      duration === 0 ? 0 : Math.round((duration / 260) * springLinear.value.durationMs)
    style['--w-motion-spring-ease'] = springLinear.value.easing
    style['--w-motion-spring-duration'] = `${springDuration}ms`
  }

  return style
})

const springLayout = useSpringLayout({
  getRoot: () => {
    const el = groupRef.value?.$el
    return el instanceof HTMLElement ? el : null
  },
  getConfig: () => springConfig.value,
  isDisabled: () => props.disabled,
})

interface ContainerMetrics {
  rect: DOMRect
  scrollLeft: number
  scrollTop: number
  borderLeft: number
  borderTop: number
}

const preUpdateRects = new WeakMap<HTMLElement, DOMRect>()
const preUpdateMargins = new WeakMap<HTMLElement, { marginLeft: number; marginTop: number }>()
let containingBlockCache = new WeakMap<HTMLElement, HTMLElement>()
let containerMetricsCache = new WeakMap<HTMLElement, ContainerMetrics>()

function captureChildRects(captured?: Map<HTMLElement, DOMRect> | null) {
  if (!props.absoluteLeave || props.disabled) return
  if (captured) {
    for (const [child, rect] of captured) {
      preUpdateRects.set(child, rect)
      const style = getComputedStyle(child)
      preUpdateMargins.set(child, {
        marginLeft: toPixels(style.marginLeft),
        marginTop: toPixels(style.marginTop),
      })
    }
    return
  }
  const root = groupRef.value?.$el
  if (!(root instanceof HTMLElement)) return
  const children: HTMLElement[] = []
  for (const child of Array.from(root.children)) {
    if (child instanceof HTMLElement) {
      preUpdateRects.set(child, child.getBoundingClientRect())
      children.push(child)
    }
  }
  for (const child of children) {
    const style = getComputedStyle(child)
    preUpdateMargins.set(child, {
      marginLeft: toPixels(style.marginLeft),
      marginTop: toPixels(style.marginTop),
    })
  }
}

onBeforeUpdate(() => {
  containingBlockCache = new WeakMap<HTMLElement, HTMLElement>()
  containerMetricsCache = new WeakMap<HTMLElement, ContainerMetrics>()
  const captured = springLayout.capture()
  captureChildRects(captured)
})

onUpdated(() => {
  springLayout.animate()
})

watch(isSpringActive, (active) => {
  if (!active) springLayout.cancelAll()
})

onBeforeUnmount(() => {
  springLayout.cancelAll()
})

interface SavedInlineStyle {
  position: string
  left: string
  top: string
  width: string
  height: string
  boxSizing: string
}

const savedLeaveStyles = new WeakMap<HTMLElement, SavedInlineStyle>()

/**
 * Finds the element that establishes the containing block for an absolutely
 * positioned child: a non-static position, or a transform/filter/perspective
 * or paint containment. Results are cached per update batch so removing many
 * items at once does not repeat the ancestor style scan for every sibling.
 */
function getContainingBlock(element: HTMLElement): HTMLElement {
  const doc = element.ownerDocument
  const start = element.parentElement
  if (!start) return doc.documentElement

  const cached = containingBlockCache.get(start)
  if (cached) return cached

  let parent: HTMLElement | null = start
  while (parent && parent !== doc.documentElement) {
    const style = getComputedStyle(parent)
    if (
      style.position !== 'static' ||
      style.transform !== 'none' ||
      style.filter !== 'none' ||
      style.perspective !== 'none' ||
      (style.translate && style.translate !== 'none') ||
      (style.scale && style.scale !== 'none') ||
      (style.rotate && style.rotate !== 'none') ||
      (style.backdropFilter && style.backdropFilter !== 'none') ||
      /\b(layout|paint|strict|content)\b/.test(style.contain)
    ) {
      containingBlockCache.set(start, parent)
      return parent
    }
    parent = parent.parentElement
  }

  containingBlockCache.set(start, doc.documentElement)
  return doc.documentElement
}

function toPixels(value: string): number {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function getContainerMetrics(container: HTMLElement, doc: Document): ContainerMetrics {
  const cached = containerMetricsCache.get(container)
  if (cached) return cached

  const isRoot = container === doc.documentElement
  const containerStyle = getComputedStyle(container)
  const metrics: ContainerMetrics = {
    rect: container.getBoundingClientRect(),
    // The root element's bounding rect already reflects viewport scroll.
    scrollLeft: isRoot ? 0 : container.scrollLeft || 0,
    scrollTop: isRoot ? 0 : container.scrollTop || 0,
    borderLeft: toPixels(containerStyle.borderLeftWidth),
    borderTop: toPixels(containerStyle.borderTopWidth),
  }
  containerMetricsCache.set(container, metrics)
  return metrics
}

/**
 * Pins a leaving item to its current visual position and size before it is
 * taken out of the document flow. Incorporates any mid-flight spring offset
 * so items removed while moving fade out from where the user sees them.
 */
function handleBeforeLeave(element: Element) {
  if (props.disabled || !(element instanceof HTMLElement)) {
    return
  }

  const offset = springLayout.markLeaving(element)
  if (!props.absoluteLeave || savedLeaveStyles.has(element)) return

  const container = getContainingBlock(element)
  const rect = preUpdateRects.get(element) ?? element.getBoundingClientRect()
  preUpdateRects.delete(element)
  const {
    rect: containerRect,
    scrollLeft,
    scrollTop,
    borderLeft,
    borderTop,
  } = getContainerMetrics(container, element.ownerDocument)
  const cachedMargins = preUpdateMargins.get(element)
  preUpdateMargins.delete(element)
  // Absolute `left` / `top` address the margin edge.
  let marginLeft: number
  let marginTop: number
  if (cachedMargins) {
    marginLeft = cachedMargins.marginLeft
    marginTop = cachedMargins.marginTop
  } else {
    const elementStyle = getComputedStyle(element)
    marginLeft = toPixels(elementStyle.marginLeft)
    marginTop = toPixels(elementStyle.marginTop)
  }

  savedLeaveStyles.set(element, {
    position: element.style.position,
    left: element.style.left,
    top: element.style.top,
    width: element.style.width,
    height: element.style.height,
    boxSizing: element.style.boxSizing,
  })

  element.style.position = 'absolute'
  element.style.left = `${rect.left + offset.x - containerRect.left - borderLeft + scrollLeft - marginLeft}px`
  element.style.top = `${rect.top + offset.y - containerRect.top - borderTop + scrollTop - marginTop}px`
  element.style.width = `${rect.width}px`
  element.style.height = `${rect.height}px`
  // Explicit sizes below are border-box sizes, matching the measured rect.
  element.style.boxSizing = 'border-box'
}

function restoreLeaveStyle(element: HTMLElement) {
  const saved = savedLeaveStyles.get(element)
  if (!saved) return

  savedLeaveStyles.delete(element)
  element.style.position = saved.position
  element.style.left = saved.left
  element.style.top = saved.top
  element.style.width = saved.width
  element.style.height = saved.height
  element.style.boxSizing = saved.boxSizing
}

function handleAfterLeave(element: Element) {
  if (element instanceof HTMLElement) {
    springLayout.unmarkLeaving(element)
    restoreLeaveStyle(element)
  }
}

function handleLeaveCancelled(element: Element) {
  if (element instanceof HTMLElement) {
    springLayout.unmarkLeaving(element)
    restoreLeaveStyle(element)
  }
}

/**
 * Restores any inline positioning if a leave transition is cancelled because
 * the item is re-inserted before it finished leaving.
 */
function handleBeforeEnter(element: Element) {
  if (!(element instanceof HTMLElement)) return

  springLayout.unmarkLeaving(element)
  restoreLeaveStyle(element)
}

/**
 * Evaluates the default slot inside MotionGroup's own render scope so reactive
 * list updates always trigger `onBeforeUpdate` / `onUpdated` for FLIP capture.
 */
function renderGroup() {
  const children = slots.default?.() ?? []
  return h(
    TransitionGroup,
    {
      ...forwardedAttrs.value,
      ref: groupRef,
      tag: props.tag,
      name: transitionName.value,
      appear: props.appear,
      css: !props.disabled,
      class: [rootClasses.value, attrs.class],
      style: [rootStyle.value, attrs.style],
      onBeforeEnter: handleBeforeEnter,
      onBeforeLeave: handleBeforeLeave,
      onAfterLeave: handleAfterLeave,
      onLeaveCancelled: handleLeaveCancelled,
    },
    () => children,
  )
}
</script>

<template>
  <component :is="renderGroup()" />
</template>
