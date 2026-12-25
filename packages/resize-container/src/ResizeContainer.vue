<script setup lang="ts">
import { useResize } from '@wuhu-vue-ui/core'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowReadonly,
  useAttrs,
  watch,
  type ShallowRef,
} from 'vue'
import type {
  ResizeContainerProps,
  ResizeContainerResizeEvent,
  ResizeContainerSize,
  ResizeContainerSlotProps,
} from './types'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<ResizeContainerProps>(), {
  box: 'content-box',
  debounce: 0,
  immediate: true,
})

const emit = defineEmits<{
  resize: [event: ResizeContainerResizeEvent]
}>()

defineSlots<{
  default?: (props: ResizeContainerSlotProps) => unknown
}>()

const attrs = useAttrs()
const rootRef = ref<HTMLElement>()

/**
 * Fallthrough attrs without `style`: inline styles are managed separately so
 * a re-render does not overwrite styles written by the browser at runtime
 * (for example during a native resize drag).
 */
const attrsWithoutStyle = computed(() => {
  const result: Record<string, unknown> = {}
  for (const key in attrs) {
    if (key !== 'style') result[key] = attrs[key]
  }
  return result
})

// SSR cannot run `applyDeclaredStyle`, so keep the style attribute in the
// server-rendered markup. On the client, omit `style` from vnode attrs and
// apply it imperatively in `onMounted` before paint so Vue never wipes
// runtime-written inline styles on a post-mount re-render.
const attrsForRender = computed(() =>
  typeof window === 'undefined' ? attrs : attrsWithoutStyle.value,
)

/**
 * Declared inline style is applied directly to the DOM instead of being part
 * of the vnode props. Vue re-applies a bound style on every render (the
 * optimized STYLE patch flag does not compare references), which overwrites
 * sizes the browser writes during a native resize. Tracking the last declared
 * values lets us patch only keys whose declaration actually changed, leaving
 * runtime-written values untouched.
 */
let declaredStyleValues: Record<string, string> = {}
let hasDeclaredStyle = false

/**
 * Converts a camelCase style key to its CSS spelling, including vendor
 * prefixes: `webkitTransform` -> `-webkit-transform`, `msTransform` ->
 * `-ms-transform`.
 */
const hyphenate = (value: string) => {
  const hyphenated = value.replace(/([A-Z])/g, '-$1').toLowerCase()
  return hyphenated.replace(/^(webkit|moz|ms|o)-/, '-$1-')
}

let styleScratch: CSSStyleDeclaration | null = null
let lastStyleString: string | null = null
let lastParsedStyleString: Record<string, string> = {}

function parseStyleString(value: string): Record<string, string> {
  if (value === lastStyleString) return lastParsedStyleString
  if (!styleScratch) styleScratch = document.createElement('div').style
  styleScratch.cssText = value
  const result: Record<string, string> = {}

  for (let index = 0; index < styleScratch.length; index += 1) {
    const key = styleScratch.item(index)
    const item = styleScratch.getPropertyValue(key)
    result[key] = styleScratch.getPropertyPriority(key) ? `${item} !important` : item
  }

  lastStyleString = value
  lastParsedStyleString = result
  return result
}

const UNITLESS_PROPERTIES = new Set([
  'animation-iteration-count',
  'aspect-ratio',
  'border-image-outset',
  'border-image-slice',
  'border-image-width',
  'column-count',
  'fill-opacity',
  'flex',
  'flex-grow',
  'flex-shrink',
  'flood-opacity',
  'font-weight',
  'grid-column',
  'grid-column-end',
  'grid-column-start',
  'grid-row',
  'grid-row-end',
  'grid-row-start',
  'line-height',
  'opacity',
  'order',
  'orphans',
  'scale',
  'stop-opacity',
  'stroke-miterlimit',
  'stroke-opacity',
  'tab-size',
  'widows',
  'z-index',
  'zoom',
])

function styleValueToCss(key: string, value: unknown): string {
  if (key.startsWith('--')) return String(value)
  if (typeof value !== 'number') return String(value)

  const property = hyphenate(key)
  return UNITLESS_PROPERTIES.has(property) ? String(value) : `${value}px`
}

function readDeclaredStyleValues(value: unknown): Record<string, string> {
  if (value == null) return {}
  if (typeof value === 'string') return parseStyleString(value)

  if (Array.isArray(value)) {
    const result: Record<string, string> = {}
    for (const item of value) Object.assign(result, readDeclaredStyleValues(item))
    return result
  }

  if (typeof value === 'object') {
    const result: Record<string, string> = {}
    for (const key in value) {
      const item = (value as Record<string, unknown>)[key]
      if (item != null) {
        const property = key.startsWith('--') ? key : hyphenate(key)
        result[property] = styleValueToCss(property, item)
      }
    }
    return result
  }

  return {}
}

const IMPORTANT_PATTERN = /\s*!important\s*$/i

function setStyleValue(element: HTMLElement, key: string, value: string) {
  const property = key.startsWith('--') ? key : hyphenate(key)

  if (IMPORTANT_PATTERN.test(value)) {
    element.style.setProperty(property, value.replace(IMPORTANT_PATTERN, '').trim(), 'important')
    return
  }

  element.style.setProperty(property, value)
}

function removeStyleValue(element: HTMLElement, key: string) {
  const property = key.startsWith('--') ? key : hyphenate(key)
  element.style.removeProperty(property)
}

function applyDeclaredStyle() {
  if (attrs.style == null && !hasDeclaredStyle) return
  const element = rootRef.value
  if (!element) return
  const nextValues = readDeclaredStyleValues(attrs.style)
  const previous = declaredStyleValues

  const keys = new Set([...Object.keys(previous), ...Object.keys(nextValues)])
  let changed = false
  for (const key of keys) {
    if (previous[key] !== nextValues[key]) {
      changed = true
      break
    }
  }
  if (!changed) return

  declaredStyleValues = nextValues
  hasDeclaredStyle = Object.keys(nextValues).length > 0

  for (const key in previous) {
    if (!(key in nextValues)) removeStyleValue(element, key)
  }
  for (const key in nextValues) {
    if (previous[key] !== nextValues[key]) setStyleValue(element, key, nextValues[key])
  }
}

// Attribute updates that replace the style binding re-render the component, so
// re-apply after each update as well as watching nested style-object mutations.
onUpdated(applyDeclaredStyle)
watch(() => attrs.style, applyDeclaredStyle, { deep: true })

function createContentRect(widthValue: number, heightValue: number): DOMRectReadOnly {
  if (typeof DOMRectReadOnly === 'function') {
    return new DOMRectReadOnly(0, 0, widthValue, heightValue)
  }
  return {
    x: 0,
    y: 0,
    width: widthValue,
    height: heightValue,
    top: 0,
    right: widthValue,
    bottom: heightValue,
    left: 0,
    toJSON() {
      return this
    },
  } as DOMRectReadOnly
}

function measureContentRect(element: HTMLElement): DOMRectReadOnly {
  const rect = element.getBoundingClientRect()
  if (typeof getComputedStyle !== 'function') return createContentRect(rect.width, rect.height)
  const style = getComputedStyle(element)
  const horizontalInset =
    (Number.parseFloat(style.paddingLeft) || 0) +
    (Number.parseFloat(style.paddingRight) || 0) +
    (Number.parseFloat(style.borderLeftWidth) || 0) +
    (Number.parseFloat(style.borderRightWidth) || 0)
  const verticalInset =
    (Number.parseFloat(style.paddingTop) || 0) +
    (Number.parseFloat(style.paddingBottom) || 0) +
    (Number.parseFloat(style.borderTopWidth) || 0) +
    (Number.parseFloat(style.borderBottomWidth) || 0)
  return createContentRect(
    Math.max(0, rect.width - horizontalInset),
    Math.max(0, rect.height - verticalInset),
  )
}

function createPayload(
  record: ResizeObserverEntry | null,
  measuredSize: { width: number; height: number },
): ResizeContainerResizeEvent {
  const contentRect =
    record?.contentRect ??
    (props.box !== 'content-box' && rootRef.value
      ? measureContentRect(rootRef.value)
      : createContentRect(measuredSize.width, measuredSize.height))

  return {
    ...measuredSize,
    contentRect,
    borderBoxSize: record?.borderBoxSize ?? null,
    contentBoxSize: record?.contentBoxSize ?? null,
    devicePixelContentBoxSize: record?.devicePixelContentBoxSize ?? null,
    entry: record,
  }
}

let lastPayload: ResizeContainerResizeEvent | null = null

const { width, height, entry, start, stop, measure } = useResize(rootRef, {
  box: () => props.box,
  debounce: () => props.debounce,
  immediate: false,
  onResize: (measuredSize, record) => {
    if (!rootRef.value) return

    const payload = createPayload(record, measuredSize)
    lastPayload = payload
    emit('resize', payload)
  },
})

const slotProps = computed<ResizeContainerSlotProps>(() => ({
  width: width.value,
  height: height.value,
  entry: entry.value,
}))

watch(
  () => props.immediate,
  (value) => {
    if (value) {
      nextTick(() => {
        if (props.immediate) measure()
      })
    }
  },
)

watch(
  () => props.box,
  () => {
    if (props.immediate) {
      nextTick(() => {
        if (props.immediate) measure()
      })
    }
  },
)

onMounted(() => {
  applyDeclaredStyle()
  if (props.immediate) measure()
})

onBeforeUnmount(() => {
  stop()
})

/**
 * Reads the current size synchronously and forces one `resize` event, even if
 * the size did not change since the last observation.
 */
function getSize(): ResizeContainerSize {
  lastPayload = null
  measure()
  return lastPayload ?? { width: width.value, height: height.value, entry: entry.value }
}

interface ResizeContainerExpose {
  width: Readonly<ShallowRef<number>>
  height: Readonly<ShallowRef<number>>
  entry: Readonly<ShallowRef<ResizeObserverEntry | null>>
  start: () => void
  stop: () => void
  getSize: () => ResizeContainerSize
}

defineExpose<ResizeContainerExpose>({
  width: shallowReadonly(width),
  height: shallowReadonly(height),
  entry: shallowReadonly(entry),
  start,
  stop,
  getSize,
})
</script>

<template>
  <div ref="rootRef" class="w-resize-container" v-bind="attrsForRender">
    <slot v-bind="slotProps" />
  </div>
</template>
