<script setup lang="ts">
import { Tooltip } from '@wuhu-vue-ui/tooltip'
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue'
import type { EllipsisActionSlotProps, EllipsisProps, EllipsisTooltipSlotProps } from './types'

const props = withDefaults(defineProps<EllipsisProps>(), {
  text: '',
  lines: 1,
  expandable: false,
  // Keep `undefined` so Vue's boolean casting does not force controlled mode.
  expanded: undefined,
  tooltip: false,
  tooltipPlacement: 'top',
  tag: 'div',
})

const emit = defineEmits<{
  'update:expanded': [expanded: boolean]
  expand: []
  collapse: []
}>()

const slots = defineSlots<{
  default?: () => unknown
  action?: (props: EllipsisActionSlotProps) => unknown
  tooltip?: (props: EllipsisTooltipSlotProps) => unknown
}>()

const contentRef = ref<HTMLElement | null>(null)
const internalExpanded = ref(false)
const isControlled = computed(() => props.expanded !== undefined)
const expanded = computed(() =>
  isControlled.value ? Boolean(props.expanded) : internalExpanded.value,
)
const overflowed = ref(false)
const tooltipVisible = ref(false)
const measuredText = ref('')

const INLINE_CONTENT_TAGS = new Set([
  'a',
  'button',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'label',
  'p',
  'small',
  'span',
  'strong',
])

const contentTag = computed(() =>
  INLINE_CONTENT_TAGS.has(props.tag.toLowerCase()) ? 'span' : 'div',
)

let observer: ResizeObserver | undefined
let observedElement: HTMLElement | null = null
let measurePending = false
let unmounted = false

const lineCount = computed(() =>
  Number.isFinite(props.lines) ? Math.max(1, Math.floor(props.lines)) : 1,
)
const contentText = computed(() => props.text ?? '')
const tooltipText = computed(() => contentText.value || measuredText.value)
const showAction = computed(() => props.expandable && overflowed.value)
const showTooltip = computed(() => props.tooltip && overflowed.value && !expanded.value)

const rootClasses = computed(() => ({
  'is-expanded': expanded.value,
  'is-overflowed': overflowed.value,
  'has-action': showAction.value,
}))

const contentClasses = computed(() => ({
  'is-expanded': expanded.value,
}))

const contentStyle = computed<Record<string, string>>(() => ({
  '--w-ellipsis-lines': String(lineCount.value),
}))

const actionSlotProps = computed<EllipsisActionSlotProps>(() => ({
  expanded: expanded.value,
  toggle,
  overflowed: overflowed.value,
}))

const tooltipSlotProps = computed<EllipsisTooltipSlotProps>(() => ({
  text: tooltipText.value,
}))

/**
 * Reads the intrinsic overflow while the clamp is active. An expanded element
 * is temporarily re-clamped synchronously and restored before the browser can
 * paint, so no visual jump occurs and the ResizeObserver sees a net-zero
 * change.
 */
let lastMeasuredText = ''

function measureOverflow() {
  const element = contentRef.value
  if (!element) return
  if (slots.default) {
    lastMeasuredText = element.textContent ?? ''
    if (measuredText.value !== lastMeasuredText) {
      measuredText.value = lastMeasuredText
    }
  }

  if (!expanded.value) {
    overflowed.value = element.scrollHeight > element.clientHeight + 1
    return
  }

  const { display, overflow, webkitLineClamp } = element.style
  element.style.display = '-webkit-box'
  element.style.overflow = 'hidden'
  element.style.webkitLineClamp = String(lineCount.value)

  try {
    overflowed.value = element.scrollHeight > element.clientHeight + 1
  } finally {
    element.style.display = display
    element.style.overflow = overflow
    element.style.webkitLineClamp = webkitLineClamp
  }
}

function scheduleMeasure() {
  if (measurePending || unmounted) return
  measurePending = true
  nextTick(() => {
    measurePending = false
    if (!unmounted) measureOverflow()
  })
}

function toggle() {
  const next = !expanded.value
  if (!isControlled.value) {
    internalExpanded.value = next
  }
  emit('update:expanded', next)
  if (next) {
    emit('expand')
  } else {
    emit('collapse')
  }
}

function handleMouseEnter() {
  if (showTooltip.value) tooltipVisible.value = true
}

function handleFocusIn() {
  if (showTooltip.value) tooltipVisible.value = true
}

function hideTooltip() {
  tooltipVisible.value = false
}

function handleFocusOut(event: FocusEvent) {
  const nextTarget = event.relatedTarget as Node | null
  if (!nextTarget || !contentRef.value?.contains(nextTarget)) {
    hideTooltip()
  }
}

watch(expanded, scheduleMeasure)
watch([() => props.text, lineCount], scheduleMeasure)
watch(showTooltip, (value) => {
  if (!value) hideTooltip()
})

function observeContent(element: HTMLElement | null): boolean {
  if (element === observedElement) return false
  observer?.disconnect()
  observer = undefined
  observedElement = element
  if (typeof ResizeObserver !== 'undefined' && element) {
    observer = new ResizeObserver(scheduleMeasure)
    observer.observe(element)
  }
  return true
}

function syncContentElement(element: HTMLElement | null) {
  if (unmounted) return
  if (observeContent(element) && element) {
    measureOverflow()
  }
}

watch(contentRef, syncContentElement, { flush: 'post' })

onMounted(() => {
  syncContentElement(contentRef.value)
})

onUpdated(() => {
  if (!slots.default) return
  const currentText = contentRef.value?.textContent ?? ''
  if (currentText !== lastMeasuredText) scheduleMeasure()
})

onBeforeUnmount(() => {
  unmounted = true
  observer?.disconnect()
  observer = undefined
  observedElement = null
})
</script>

<template>
  <component :is="tag" class="w-ellipsis" :class="rootClasses">
    <component
      :is="contentTag"
      ref="contentRef"
      class="w-ellipsis__content"
      :class="contentClasses"
      :style="contentStyle"
      :tabindex="showTooltip ? 0 : undefined"
      @mouseenter="handleMouseEnter"
      @mouseleave="hideTooltip"
      @focusin="handleFocusIn"
      @focusout="handleFocusOut"
    >
      <slot>{{ contentText }}</slot>
    </component>

    <button
      v-if="showAction"
      type="button"
      class="w-ellipsis__action"
      :aria-expanded="expanded ? 'true' : 'false'"
      @click="toggle"
    >
      <slot name="action" v-bind="actionSlotProps">
        {{ expanded ? '收起' : '展开' }}
      </slot>
    </button>

    <Tooltip
      v-if="showTooltip"
      :open="tooltipVisible"
      :anchor="contentRef"
      :placement="tooltipPlacement"
      :offset="6"
      @update:open="tooltipVisible = $event"
    >
      <template #content>
        <slot name="tooltip" v-bind="tooltipSlotProps">{{ tooltipText }}</slot>
      </template>
    </Tooltip>
  </component>
</template>
