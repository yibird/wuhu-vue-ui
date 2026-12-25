<script setup lang="ts">
import {
  Comment,
  Fragment,
  Text,
  computed,
  defineComponent,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  ref,
  shallowRef,
  watch,
  type VNode,
} from 'vue'
import type {
  TypingAnimationExpose,
  TypingAnimationPhase,
  TypingAnimationProps,
  TypingAnimationSlotProps,
  TypingAnimationWordPayload,
} from './types'
import { useTypingAnimation } from './useTypingAnimation'

const props = withDefaults(defineProps<TypingAnimationProps>(), {
  text: undefined,
  words: undefined,
  as: 'span',
  duration: 100,
  typeSpeed: undefined,
  deleteSpeed: undefined,
  delay: 0,
  pauseDelay: 1000,
  loop: false,
  startOnView: true,
  viewportMargin: '0px',
  showCursor: true,
  blinkCursor: true,
  cursorStyle: 'line',
  hideCursorOnComplete: false,
  paused: false,
  classes: undefined,
  styles: undefined,
})

const emit = defineEmits<{
  start: []
  'word-complete': [payload: TypingAnimationWordPayload]
  'word-change': [payload: TypingAnimationWordPayload]
  complete: []
  'phase-change': [phase: TypingAnimationPhase]
}>()

const slots = defineSlots<{
  default?: (props: TypingAnimationSlotProps) => unknown
  cursor?: (props: TypingAnimationSlotProps) => unknown
}>()

const rootRef = shallowRef<HTMLElement | null>(null)
const isMounted = ref(false)
const isInView = ref(false)
const slotText = ref('')
let observer: IntersectionObserver | undefined

function extractTextFromVNodes(nodes: VNode[]): string {
  let result = ''
  for (const node of nodes) {
    if (node.type === Comment) continue
    if (node.type === Text) {
      result += typeof node.children === 'string' ? node.children : ''
    } else if (node.type === Fragment && Array.isArray(node.children)) {
      result += extractTextFromVNodes(node.children as VNode[])
    } else if (typeof node.children === 'string') {
      result += node.children
    } else if (Array.isArray(node.children)) {
      result += extractTextFromVNodes(node.children as VNode[])
    }
  }
  return result
}

const SlotTextCapture = defineComponent({
  setup(_, { slots: innerSlots }) {
    let latest = ''
    const sync = () => {
      if (slotText.value !== latest) {
        slotText.value = latest
      }
    }
    onMounted(sync)
    onUpdated(sync)
    return () => {
      latest = extractTextFromVNodes(innerSlots.default?.() ?? []).trim()
      return null
    }
  },
})

const hasPropSource = computed(
  () => (props.words !== undefined && props.words.length > 0) || props.text !== undefined,
)

const resolvedWords = computed<string[]>(() => {
  if (props.words !== undefined && props.words.length > 0) {
    return props.words
  }
  if (props.text !== undefined) {
    return [props.text]
  }
  return slotText.value ? [slotText.value] : []
})

const hasCustomDefaultSlot = computed<boolean>(() => hasPropSource.value && Boolean(slots.default))
const hasCustomCursorSlot = computed<boolean>(() => Boolean(slots.cursor))
const canRun = computed(() => isMounted.value && (!props.startOnView || isInView.value))
const srText = computed(() => {
  if (props.loop) return ''
  const words = resolvedWords.value
  return words.length > 0 ? (words[words.length - 1] ?? '') : ''
})

const {
  displayText,
  currentWord,
  wordIndex,
  phase,
  isComplete,
  isPaused,
  reducedMotion,
  start,
  pause,
  resume,
  restart,
} = useTypingAnimation({
  words: resolvedWords,
  typeSpeed: () => props.typeSpeed ?? props.duration,
  deleteSpeed: () => props.deleteSpeed,
  delay: () => props.delay,
  pauseDelay: () => props.pauseDelay,
  loop: () => props.loop,
  active: canRun,
  paused: () => props.paused,
  onStart: () => emit('start'),
  onWordComplete: (payload) => emit('word-complete', payload),
  onWordChange: (payload) => emit('word-change', payload),
  onComplete: () => emit('complete'),
  onPhaseChange: (nextPhase) => emit('phase-change', nextPhase),
})

const isCursorVisible = computed(() => {
  if (!props.showCursor) return false
  if (props.hideCursorOnComplete && isComplete.value) return false
  return true
})

const shouldBlink = computed(
  () =>
    props.blinkCursor &&
    !reducedMotion.value &&
    phase.value !== 'typing' &&
    phase.value !== 'deleting' &&
    (!isPaused.value || phase.value === 'idle'),
)

const slotProps = computed<TypingAnimationSlotProps>(() => ({
  displayText: displayText.value,
  currentWord: currentWord.value,
  wordIndex: wordIndex.value,
  phase: phase.value,
  isComplete: isComplete.value,
  isPaused: isPaused.value,
  isCursorVisible: isCursorVisible.value,
}))

const captureSlotProps: TypingAnimationSlotProps = Object.freeze({
  displayText: '',
  currentWord: '',
  wordIndex: 0,
  phase: 'idle',
  isComplete: false,
  isPaused: false,
  isCursorVisible: false,
})

const rootClasses = computed(() => [
  'w-typing-animation',
  `is-${phase.value}`,
  {
    'is-paused': isPaused.value,
    'is-complete': isComplete.value,
  },
  props.classes?.root,
])

const textClasses = computed(() => ['w-typing-animation__text', props.classes?.text])

const cursorClasses = computed(() => [
  'w-typing-animation__cursor',
  hasCustomCursorSlot.value
    ? 'w-typing-animation__cursor--custom'
    : `w-typing-animation__cursor--${props.cursorStyle}`,
  {
    'is-blinking': shouldBlink.value,
  },
  props.classes?.cursor,
])

function disconnectObserver() {
  observer?.disconnect()
  observer = undefined
}

function setupObserver() {
  disconnectObserver()
  if (!isMounted.value) return

  if (!props.startOnView) {
    isInView.value = true
    return
  }

  if (isInView.value) return

  if (typeof IntersectionObserver === 'undefined' || !rootRef.value) {
    isInView.value = true
    return
  }

  try {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          isInView.value = true
          disconnectObserver()
        }
      },
      {
        rootMargin: props.viewportMargin,
        threshold: 0,
      },
    )
    observer.observe(rootRef.value)
  } catch {
    isInView.value = true
  }
}

watch(
  () => [props.startOnView, props.viewportMargin],
  () => {
    setupObserver()
  },
)

watch(
  rootRef,
  (nextRoot, prevRoot) => {
    if (!prevRoot || !nextRoot || nextRoot === prevRoot) return
    setupObserver()
  },
  { flush: 'post' },
)

onMounted(() => {
  isMounted.value = true
  setupObserver()
})

onBeforeUnmount(() => {
  disconnectObserver()
})

defineExpose<TypingAnimationExpose>({
  displayText,
  wordIndex,
  phase,
  isComplete,
  isPaused,
  start: () => {
    const wasActive = canRun.value
    isInView.value = true
    disconnectObserver()
    if (wasActive) {
      start()
    }
  },
  pause,
  resume,
  restart: () => {
    const wasActive = canRun.value
    disconnectObserver()
    if (wasActive) {
      isInView.value = true
      restart()
    } else {
      restart()
      isInView.value = true
    }
  },
})
</script>

<template>
  <component :is="as" ref="rootRef" :class="rootClasses" :style="styles?.root">
    <SlotTextCapture v-if="!hasPropSource">
      <slot v-bind="captureSlotProps" />
    </SlotTextCapture>
    <span v-if="!loop && srText" class="w-typing-animation__sr-only">{{ srText }}</span>
    <span
      :class="textClasses"
      :style="styles?.text"
      :aria-hidden="!loop && srText ? 'true' : undefined"
    >
      <slot v-if="hasCustomDefaultSlot" v-bind="slotProps" />
      <template v-else>{{ displayText }}</template>
    </span>
    <span v-if="isCursorVisible" :class="cursorClasses" :style="styles?.cursor" aria-hidden="true">
      <slot name="cursor" v-bind="slotProps" />
    </span>
  </component>
</template>
