<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onMounted,
  readonly,
  ref,
  shallowReadonly,
  shallowRef,
  watch,
  type Ref,
  type ShallowRef,
} from 'vue'
import type { LazyContainerChangeEvent, LazyContainerProps, LazyContainerSlotProps } from './types'

const props = withDefaults(defineProps<LazyContainerProps>(), {
  root: null,
  rootMargin: '0px',
  threshold: 0,
  once: false,
})

const emit = defineEmits<{
  enter: [event: LazyContainerChangeEvent]
  leave: [event: LazyContainerChangeEvent]
  change: [event: LazyContainerChangeEvent]
}>()

defineSlots<{
  default?: (props: LazyContainerSlotProps) => unknown
  placeholder?: (props: LazyContainerSlotProps) => unknown
}>()

const rootRef = ref<HTMLElement>()
const isVisible = ref(false)
const hasEntered = ref(false)
const entry = shallowRef<IntersectionObserverEntry | null>(null)
let observer: IntersectionObserver | undefined

const slotProps = computed<LazyContainerSlotProps>(() => ({
  isVisible: isVisible.value,
  hasEntered: hasEntered.value,
  entry: entry.value,
}))

function markVisible() {
  isVisible.value = true
  hasEntered.value = true
}

function handleIntersection(entries: IntersectionObserverEntry[]) {
  const nextEntry =
    (props.once ? entries.find((item) => item.isIntersecting) : undefined) ??
    entries[entries.length - 1]
  if (!nextEntry) return

  const wasVisible = isVisible.value
  const nextVisible = nextEntry.isIntersecting

  entry.value = nextEntry
  isVisible.value = nextVisible
  if (nextVisible) hasEntered.value = true

  const payload: LazyContainerChangeEvent = {
    isIntersecting: nextVisible,
    entry: nextEntry,
  }

  if (nextVisible !== wasVisible) {
    if (nextVisible) emit('enter', payload)
    else emit('leave', payload)
    emit('change', payload)
  }

  if (props.once && nextVisible) disconnect()
}

function disconnect() {
  observer?.disconnect()
  observer = undefined
}

function normalizeThreshold(value: number | number[]): number | number[] {
  if (Array.isArray(value)) {
    const clamped = value
      .filter((item) => Number.isFinite(item))
      .map((item) => Math.min(1, Math.max(0, item)))
    return clamped.length > 0 ? clamped : 0
  }
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

function observe() {
  disconnect()

  if (!rootRef.value) return

  if (typeof IntersectionObserver === 'undefined') {
    markVisible()
    return
  }

  try {
    observer = new IntersectionObserver(handleIntersection, {
      root: props.root as Element | Document | null,
      rootMargin: props.rootMargin,
      threshold: normalizeThreshold(props.threshold),
    })
    observer.observe(rootRef.value)
  } catch {
    markVisible()
  }
}

/** Compare threshold arrays by value so a new but equal array is a no-op. */
function serializeThreshold(value: number | number[]): string {
  return Array.isArray(value) ? value.join(',') : String(value)
}

const thresholdKey = computed(() => serializeThreshold(props.threshold))

watch([() => props.root, () => props.rootMargin, thresholdKey], () => {
  if (props.once && hasEntered.value) return
  observe()
})

watch(
  () => props.once,
  (once) => {
    if (once) {
      if (hasEntered.value) disconnect()
    } else if (!observer && rootRef.value) {
      observe()
    }
  },
)

onMounted(() => {
  observe()
})

onBeforeUnmount(() => {
  disconnect()
})

interface LazyContainerExpose {
  isVisible: Readonly<Ref<boolean>>
  hasEntered: Readonly<Ref<boolean>>
  entry: Readonly<ShallowRef<IntersectionObserverEntry | null>>
  observe: () => void
  disconnect: () => void
}

defineExpose<LazyContainerExpose>({
  isVisible: readonly(isVisible),
  hasEntered: readonly(hasEntered),
  entry: shallowReadonly(entry),
  observe,
  disconnect,
})
</script>

<template>
  <div ref="rootRef" class="w-lazy-container" :class="{ 'is-entered': hasEntered }">
    <slot v-if="hasEntered" v-bind="slotProps" />
    <slot v-else name="placeholder" v-bind="slotProps">
      <span class="w-lazy-container__placeholder" aria-hidden="true" />
    </slot>
  </div>
</template>
