<script setup lang="ts">
import { usePrefersReducedMotion } from '@wuhu-vue-ui/core'
import {
  computed,
  defineComponent,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  readonly,
  shallowRef,
  useTemplateRef,
  watch,
  type CSSProperties,
} from 'vue'
import type {
  TextAnimateExpose,
  TextAnimateProps,
  TextAnimateSegment,
  TextAnimateSegmentSlotProps,
} from './types'
import {
  computeTextAnimateTiming,
  extractSlotText,
  getPresetClassSuffix,
  serializeThreshold,
  splitTextSegments,
} from './utils'

const props = withDefaults(defineProps<TextAnimateProps>(), {
  text: undefined,
  animation: 'fadeIn',
  by: 'word',
  as: 'p',
  delay: 0,
  duration: 0.3,
  stagger: undefined,
  startOnView: true,
  once: false,
  rootMargin: '0px',
  threshold: 0,
  easing: undefined,
  disabled: false,
  segmentClass: undefined,
  segmentStyle: undefined,
})

const emit = defineEmits<{
  start: []
  complete: []
}>()

const slots = defineSlots<{
  default?: () => unknown
  segment?: (props: TextAnimateSegmentSlotProps) => unknown
}>()

const rootRef = useTemplateRef<HTMLElement>('rootRef')
const prefersReducedMotion = usePrefersReducedMotion()

const hasMounted = shallowRef(false)
const isActive = shallowRef(false)
const isComplete = shallowRef(false)
const playKey = shallowRef(0)

let observer: IntersectionObserver | undefined
let completeTimer: ReturnType<typeof setTimeout> | undefined
let animationStartedAt = 0
let hasTriggeredOnce = false
let unmounted = false
let lastAnimatedSignature = ''
const slotVersion = shallowRef(0)

const resolvedText = computed<string>(() => {
  void slotVersion.value
  if (props.text !== undefined) return props.text
  const vnodes = slots.default?.()
  return Array.isArray(vnodes) ? extractSlotText(vnodes) : ''
})

// Tracks non-reactive slot replacements inside render phase so `resolvedText`
// stays fresh without invoking `slots.default()` outside render.
const SlotTextTracker = defineComponent({
  setup(_, { slots: innerSlots }) {
    let latest = ''
    const sync = () => {
      if (props.text === undefined && latest !== resolvedText.value) {
        slotVersion.value += 1
      }
    }
    onUpdated(sync)
    return () => {
      if (props.text === undefined) {
        const vnodes = innerSlots.default?.()
        latest = Array.isArray(vnodes) ? extractSlotText(vnodes) : ''
      }
      return null
    }
  },
})

const segments = computed<TextAnimateSegment[]>(() =>
  splitTextSegments(resolvedText.value, props.by),
)

const animatedSegmentCount = computed(() =>
  segments.value.reduce((count, item) => (item.kind === 'segment' ? count + 1 : count), 0),
)

const timing = computed(() =>
  computeTextAnimateTiming(animatedSegmentCount.value, props.delay, props.duration, props.stagger),
)

const presetSuffix = computed(() => getPresetClassSuffix(props.animation))

const isWaiting = computed(
  () => hasMounted.value && props.startOnView && !props.disabled && !isActive.value,
)

const rootClasses = computed(() => [
  'w-text-animate',
  `w-text-animate--${presetSuffix.value}`,
  `w-text-animate--by-${props.by}`,
  {
    'is-waiting': isWaiting.value,
    'is-active': isActive.value && !props.disabled,
    'is-complete': isComplete.value,
    'is-disabled': props.disabled,
    'is-once': props.once,
  },
])

function formatMs(seconds: number): string {
  return `${Math.round(Math.max(0, seconds) * 100_000) / 100}ms`
}

const rootStyle = computed<Record<string, string>>(() => {
  const styles: Record<string, string> = {
    '--w-text-animate-duration': formatMs(timing.value.itemDurationSeconds),
  }
  if (props.easing) {
    styles['--w-text-animate-easing'] = props.easing
    styles['--w-text-animate-spring-easing'] = props.easing
  }
  return styles
})

const segmentBaseClasses = computed(() => [
  'w-text-animate__segment',
  {
    'w-text-animate__segment--line': props.by === 'line',
    'w-text-animate__segment--text': props.by === 'text',
  },
  props.segmentClass,
])

function getSegmentStyle(
  animateIndex: number,
): (CSSProperties | Record<string, string> | undefined)[] {
  const delaySeconds = timing.value.delaySeconds + animateIndex * timing.value.staggerSeconds
  return [
    props.segmentStyle,
    {
      '--w-text-animate-segment-delay': formatMs(delaySeconds),
    },
  ]
}

function clearCompleteTimer() {
  if (completeTimer !== undefined) {
    clearTimeout(completeTimer)
    completeTimer = undefined
  }
}

function disconnectObserver() {
  observer?.disconnect()
  observer = undefined
}

function getCurrentSignature(): string {
  return `${props.animation}\0${props.by}\0${resolvedText.value}`
}

function activate(restart = false) {
  if (unmounted) return
  clearCompleteTimer()

  if (props.disabled) {
    isActive.value = true
    isComplete.value = true
    return
  }

  hasTriggeredOnce = true
  lastAnimatedSignature = getCurrentSignature()
  animationStartedAt = Date.now()
  isComplete.value = false
  if (restart || isActive.value) {
    playKey.value += 1
  }
  isActive.value = true
  emit('start')

  const totalMs = timing.value.totalDurationMs
  if (prefersReducedMotion.value || totalMs <= 0) {
    isComplete.value = true
    emit('complete')
    return
  }

  completeTimer = setTimeout(() => {
    completeTimer = undefined
    if (unmounted) return
    isComplete.value = true
    emit('complete')
  }, totalMs)
}

function deactivate() {
  clearCompleteTimer()
  animationStartedAt = 0
  isActive.value = false
  isComplete.value = false
}

function handleIntersection(entries: IntersectionObserverEntry[]) {
  if (unmounted) return
  const latest = entries[entries.length - 1]
  if (!latest) return

  if (latest.isIntersecting) {
    if (!isActive.value) {
      activate()
    }
    if (props.once) {
      disconnectObserver()
    }
  } else if (!props.once && isActive.value) {
    deactivate()
  }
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
  disconnectObserver()

  if (props.disabled) {
    isActive.value = true
    isComplete.value = true
    return
  }

  if (!props.startOnView) {
    activate()
    return
  }

  if (props.once && hasTriggeredOnce) {
    return
  }

  const element = rootRef.value
  if (typeof IntersectionObserver === 'undefined' || !element) {
    activate()
    return
  }

  try {
    observer = new IntersectionObserver(handleIntersection, {
      rootMargin: props.rootMargin,
      threshold: normalizeThreshold(props.threshold),
    })
    observer.observe(element)
  } catch {
    activate()
  }
}

function replay() {
  if (!hasMounted.value || props.disabled) return
  activate(true)
}

const thresholdKey = computed(() => serializeThreshold(props.threshold))

watch(
  () => props.disabled,
  (disabled) => {
    if (!hasMounted.value) return
    if (disabled) {
      clearCompleteTimer()
      disconnectObserver()
      isActive.value = true
      isComplete.value = true
      return
    }
    if (props.startOnView) {
      isActive.value = false
      isComplete.value = false
      hasTriggeredOnce = false
      observe()
    } else {
      activate(true)
    }
  },
)

watch(
  () => props.startOnView,
  (startOnView) => {
    if (!hasMounted.value || props.disabled) return
    if (startOnView) {
      hasTriggeredOnce = false
      deactivate()
      observe()
    } else {
      disconnectObserver()
      if (!isActive.value) activate()
    }
  },
)

watch([() => props.rootMargin, thresholdKey], () => {
  if (!hasMounted.value || !props.startOnView || props.disabled) return
  if (props.once && hasTriggeredOnce) return
  observe()
})

watch(
  rootRef,
  (element, previous) => {
    if (!hasMounted.value || !previous || !element || element === previous) return
    if (!props.startOnView || props.disabled) return
    if (props.once && hasTriggeredOnce) return
    if (!isActive.value) observe()
  },
  { flush: 'post' },
)

watch(
  () => props.once,
  (once) => {
    if (!hasMounted.value || !props.startOnView || props.disabled) return
    if (once) {
      if (hasTriggeredOnce) disconnectObserver()
    } else if (!observer && rootRef.value) {
      observe()
    }
  },
)

watch(
  () => [timing.value.totalDurationMs, prefersReducedMotion.value] as const,
  ([totalMs, reduced]) => {
    if (!hasMounted.value || props.disabled || !isActive.value || isComplete.value) return
    clearCompleteTimer()
    const elapsed = animationStartedAt > 0 ? Math.max(0, Date.now() - animationStartedAt) : 0
    const remainingMs = totalMs - elapsed
    if (reduced || remainingMs <= 0) {
      isComplete.value = true
      emit('complete')
      return
    }
    completeTimer = setTimeout(() => {
      completeTimer = undefined
      if (unmounted) return
      isComplete.value = true
      emit('complete')
    }, remainingMs)
  },
)

watch(
  () => [props.animation, props.by, props.text] as const,
  () => {
    if (!hasMounted.value || props.disabled || !isActive.value) return
    const nextSignature = getCurrentSignature()
    if (nextSignature !== lastAnimatedSignature) {
      activate(true)
    }
  },
)

onMounted(() => {
  hasMounted.value = true
  observe()
})

onUpdated(() => {
  if (!hasMounted.value || props.disabled || !isActive.value) return
  const nextSignature = getCurrentSignature()
  if (nextSignature !== lastAnimatedSignature) {
    activate(true)
  }
})

onBeforeUnmount(() => {
  unmounted = true
  clearCompleteTimer()
  disconnectObserver()
})

defineExpose<TextAnimateExpose>({
  replay,
  isActive: readonly(isActive),
  isComplete: readonly(isComplete),
})
</script>

<template>
  <component :is="as" ref="rootRef" :class="rootClasses" :style="rootStyle">
    <SlotTextTracker v-if="text === undefined"><slot /></SlotTextTracker>
    <span class="w-text-animate__sr-only">{{ resolvedText }}</span>
    <span :key="playKey" class="w-text-animate__visual" aria-hidden="true">
      <template v-for="item in segments" :key="item.key">
        <br v-if="item.kind === 'break'" />
        <span v-else-if="item.kind === 'space'" class="w-text-animate__space">{{ item.text }}</span>
        <span v-else :class="segmentBaseClasses" :style="getSegmentStyle(item.animateIndex)">
          <slot
            name="segment"
            :segment="item.text"
            :index="item.animateIndex"
            :total="animatedSegmentCount"
            :by="by"
          >
            {{ item.text }}
          </slot>
        </span>
      </template>
    </span>
  </component>
</template>
