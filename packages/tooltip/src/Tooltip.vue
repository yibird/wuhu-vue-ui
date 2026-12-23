<script setup lang="ts">
import { autoUpdate, useFloating } from '@floating-ui/vue'
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { addDescribedBy, removeDescribedBy, resolveTheme } from './a11y'
import { createTooltipMiddleware, getArrowStyles } from './positioning'
import type { TooltipContentSlotProps, TooltipProps } from './types'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<TooltipProps>(), {
  content: undefined,
  placement: 'top',
  offset: 8,
  arrow: true,
  showDelay: 0,
  hideDelay: 0,
  disabled: false,
  // Keep `undefined` so Vue's boolean casting does not force the tooltip closed.
  open: undefined,
  anchor: undefined,
  teleportTo: 'body',
})

const emit = defineEmits<{
  'update:open': [open: boolean]
}>()

const slots = defineSlots<{
  default?: () => unknown
  content?: (props: TooltipContentSlotProps) => unknown
}>()

const tooltipId = useId()
const triggerRef = ref<HTMLElement | null>(null)
const floatingRef = ref<HTMLElement | null>(null)
const arrowRef = ref<HTMLElement | null>(null)
const internalOpen = ref(false)
const mirroredTheme = ref<string | null>(null)

let showTimer: ReturnType<typeof setTimeout> | undefined
let hideTimer: ReturnType<typeof setTimeout> | undefined
let describedElement: HTMLElement | null = null

const isAnchorMode = computed(() => props.anchor !== undefined)
const reference = computed(() => props.anchor ?? triggerRef.value)
const hasContent = computed(() => Boolean(props.content) || Boolean(slots.content))
const visible = computed(() => {
  if (props.disabled || !hasContent.value) return false
  if (isAnchorMode.value && !props.anchor) return false
  if (props.open !== undefined) return props.open
  return isAnchorMode.value ? true : internalOpen.value
})

const slotProps = computed<TooltipContentSlotProps>(() => ({ content: props.content }))

const middleware = computed(() => {
  const offset = Number.isFinite(props.offset) ? props.offset : 8
  return createTooltipMiddleware(
    () => offset,
    props.arrow
      ? () =>
          arrowRef.value ??
          floatingRef.value?.querySelector<HTMLElement>('.w-tooltip__arrow') ??
          null
      : undefined,
  )
})

const { floatingStyles, placement, middlewareData, isPositioned, update } = useFloating(
  reference,
  floatingRef,
  {
    open: visible,
    placement: () => props.placement,
    strategy: 'fixed',
    middleware,
    whileElementsMounted: autoUpdate,
  },
)

const arrowStyles = computed(() => getArrowStyles(placement.value, middlewareData.value.arrow))

const isReady = computed(() => {
  if (!isPositioned.value) return false
  if (!props.arrow) return true
  const data = middlewareData.value.arrow
  return data?.x != null || data?.y != null
})

/**
 * Floating UI resets `isPositioned` synchronously when `open` flips to false.
 * Preserve `.is-ready` during the leave transition if the tooltip had already
 * positioned, so the exit animation fades out from opacity 1 instead of
 * snapping invisible on the first frame.
 */
const wasReady = ref(false)
const layerReady = computed(() => isReady.value || (!visible.value && wasReady.value))

watch(
  [visible, isReady],
  ([isVisible, ready]) => {
    if (isVisible && ready) {
      wasReady.value = true
    } else if (isVisible && !ready) {
      wasReady.value = false
    }
  },
  { immediate: true },
)

function handleAfterLeave() {
  wasReady.value = false
}

watch(arrowRef, (element) => {
  if (element && visible.value) update()
})

function clearTimers() {
  if (showTimer !== undefined) {
    clearTimeout(showTimer)
    showTimer = undefined
  }
  if (hideTimer !== undefined) {
    clearTimeout(hideTimer)
    hideTimer = undefined
  }
}

function setOpen(next: boolean) {
  clearTimers()
  const current = props.open !== undefined ? props.open : internalOpen.value
  if (current === next) return
  if (props.open === undefined) {
    internalOpen.value = next
  }
  emit('update:open', next)
}

function requestShow() {
  if (props.disabled) return
  clearTimers()
  if (props.showDelay > 0) {
    showTimer = setTimeout(() => {
      showTimer = undefined
      setOpen(true)
    }, props.showDelay)
  } else {
    setOpen(true)
  }
}

function requestHide() {
  clearTimers()
  if (props.hideDelay > 0) {
    hideTimer = setTimeout(() => {
      hideTimer = undefined
      setOpen(false)
    }, props.hideDelay)
  } else {
    setOpen(false)
  }
}

function handlePointerEnter() {
  requestShow()
}

function handlePointerLeave() {
  requestHide()
}

function handleFocusIn() {
  requestShow()
}

function handleFocusOut(event: FocusEvent) {
  const nextTarget = event.relatedTarget as Node | null
  if (nextTarget && triggerRef.value?.contains(nextTarget)) return
  requestHide()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !visible.value) return
  setOpen(false)
}

function syncDescribedBy() {
  const next = visible.value ? reference.value : null

  if (describedElement && describedElement !== next) {
    removeDescribedBy(describedElement, tooltipId)
  }

  if (next) {
    addDescribedBy(next, tooltipId)
  }

  describedElement = next ?? null
}

watch([visible, reference], syncDescribedBy, { flush: 'post', immediate: true })

watch(
  [visible, reference],
  ([value]) => {
    if (value) {
      mirroredTheme.value = resolveTheme(reference.value)
    }
  },
  { immediate: true },
)

watch(
  () => props.open,
  (next) => {
    if (next !== undefined) clearTimers()
  },
)

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) {
      clearTimers()
      internalOpen.value = false
    }
  },
)

watch(
  visible,
  (value) => {
    if (typeof document === 'undefined') return
    if (value) {
      document.addEventListener('keydown', handleKeydown)
    } else {
      document.removeEventListener('keydown', handleKeydown)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  clearTimers()
  if (describedElement) {
    removeDescribedBy(describedElement, tooltipId)
    describedElement = null
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('keydown', handleKeydown)
  }
})
</script>

<template>
  <span
    v-if="!isAnchorMode"
    ref="triggerRef"
    class="w-tooltip__trigger"
    v-bind="$attrs"
    @pointerenter="handlePointerEnter"
    @pointerleave="handlePointerLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <slot />
  </span>

  <Teleport
    :to="props.teleportTo === false ? 'body' : props.teleportTo || 'body'"
    :disabled="props.teleportTo === false"
  >
    <Transition
      name="w-tooltip"
      appear
      @after-leave="handleAfterLeave"
      @leave-cancelled="handleAfterLeave"
    >
      <div
        v-if="visible"
        :id="tooltipId"
        ref="floatingRef"
        class="w-tooltip"
        :class="{ 'has-arrow': arrow, 'is-ready': layerReady }"
        role="tooltip"
        :data-placement="placement"
        :data-w-theme="mirroredTheme ?? undefined"
        :style="floatingStyles"
      >
        <div class="w-tooltip__surface">
          <span class="w-tooltip__content">
            <slot name="content" v-bind="slotProps">{{ content }}</slot>
          </span>
          <span
            v-if="arrow"
            ref="arrowRef"
            class="w-tooltip__arrow"
            aria-hidden="true"
            :style="arrowStyles"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
