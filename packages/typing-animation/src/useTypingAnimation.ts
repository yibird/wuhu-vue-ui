import { usePrefersReducedMotion } from '@wuhu-vue-ui/core'
import {
  computed,
  getCurrentScope,
  onScopeDispose,
  readonly,
  ref,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue'
import type { TypingAnimationPhase, TypingAnimationWordPayload } from './types'

export interface UseTypingAnimationOptions {
  /** Sequence of strings to animate. */
  words: MaybeRefOrGetter<string[]>
  /** Typing speed in milliseconds per character. Defaults to `100`. */
  typeSpeed?: MaybeRefOrGetter<number | undefined>
  /** Deleting speed in milliseconds per character. Defaults to half of `typeSpeed`. */
  deleteSpeed?: MaybeRefOrGetter<number | undefined>
  /** Initial delay in milliseconds before typing begins. Defaults to `0`. */
  delay?: MaybeRefOrGetter<number | undefined>
  /** Pause duration in milliseconds after typing a word before deleting it. Defaults to `1000`. */
  pauseDelay?: MaybeRefOrGetter<number | undefined>
  /** Whether to continuously loop through words. Defaults to `false`. */
  loop?: MaybeRefOrGetter<boolean | undefined>
  /** Whether the animation is allowed to run (e.g. mounted and in viewport). Defaults to `true`. */
  active?: MaybeRefOrGetter<boolean | undefined>
  /** External pause flag. Defaults to `false`. */
  paused?: MaybeRefOrGetter<boolean | undefined>
  /** Callback fired when typing begins. */
  onStart?: () => void
  /** Callback fired when a word finishes typing. */
  onWordComplete?: (payload: TypingAnimationWordPayload) => void
  /** Callback fired when advancing to the next word. */
  onWordChange?: (payload: TypingAnimationWordPayload) => void
  /** Callback fired when a non-looping sequence finishes. */
  onComplete?: () => void
  /** Callback fired whenever the state machine phase changes. */
  onPhaseChange?: (phase: TypingAnimationPhase) => void
}

export interface UseTypingAnimationReturn {
  displayText: Readonly<Ref<string>>
  currentWord: ComputedRef<string>
  wordIndex: Readonly<Ref<number>>
  phase: Readonly<Ref<TypingAnimationPhase>>
  isComplete: ComputedRef<boolean>
  isPaused: Readonly<Ref<boolean>>
  reducedMotion: Readonly<Ref<boolean>>
  start: () => void
  pause: () => void
  resume: () => void
  restart: () => void
}

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

/** Split a string into visual grapheme clusters so emoji and accents type cleanly. */
export function splitGraphemes(value: string): string[] {
  if (!value) return []
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(value), (entry) => entry.segment)
  }
  return Array.from(value)
}

function normalizeMs(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback
  return Math.max(0, Math.round(value))
}

export function useTypingAnimation(options: UseTypingAnimationOptions): UseTypingAnimationReturn {
  const reducedMotion = usePrefersReducedMotion()

  const displayText = ref('')
  const wordIndex = ref(0)
  const charIndex = ref(0)
  const phase = ref<TypingAnimationPhase>('idle')
  const isPaused = ref(Boolean(toValue(options.paused)))

  let hasStarted = false
  let disposed = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const wordList = computed(() => toValue(options.words) ?? [])
  const wordsSignature = computed(() => `${wordList.value.length}:${wordList.value.join('\0')}`)
  const graphemeList = computed(() => wordList.value.map(splitGraphemes))

  const currentWord = computed(() => wordList.value[wordIndex.value] ?? '')
  const isComplete = computed(() => phase.value === 'complete')

  const effectiveTypeSpeed = computed(() => normalizeMs(toValue(options.typeSpeed), 100))
  const effectiveDeleteSpeed = computed(() =>
    normalizeMs(toValue(options.deleteSpeed), Math.round(effectiveTypeSpeed.value / 2)),
  )
  const effectiveDelay = computed(() => normalizeMs(toValue(options.delay), 0))
  const effectivePauseDelay = computed(() => normalizeMs(toValue(options.pauseDelay), 1000))
  const isLoop = computed(() => Boolean(toValue(options.loop)))
  const isActive = computed(() => toValue(options.active) ?? true)

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  function setPhase(next: TypingAnimationPhase) {
    if (phase.value === next) return
    phase.value = next
    options.onPhaseChange?.(next)
  }

  function applyReducedMotionStatic() {
    clearTimer()
    const words = wordList.value
    if (words.length === 0) {
      displayText.value = ''
      wordIndex.value = 0
      charIndex.value = 0
      setPhase('idle')
      return
    }

    const targetIndex = isLoop.value ? 0 : words.length - 1
    const targetWord = words[targetIndex] ?? ''
    const wasComplete = phase.value === 'complete'
    wordIndex.value = targetIndex
    charIndex.value = graphemeList.value[targetIndex]?.length ?? 0
    displayText.value = targetWord
    setPhase('complete')
    if (!isLoop.value && !wasComplete) {
      options.onComplete?.()
    }
  }

  function schedule(callback: () => void, wait: number) {
    clearTimer()
    if (disposed || !isActive.value || isPaused.value || reducedMotion.value) return
    timer = setTimeout(() => {
      timer = undefined
      if (disposed || !isActive.value || isPaused.value || reducedMotion.value) return
      callback()
    }, wait)
  }

  function finishCurrentWord() {
    const words = wordList.value
    const word = words[wordIndex.value] ?? ''
    options.onWordComplete?.({ word, index: wordIndex.value })

    const hasMoreWords = wordIndex.value < words.length - 1
    if (hasMoreWords || isLoop.value) {
      setPhase('pausing')
      const wait = words.every((item) => item.length === 0)
        ? Math.max(effectivePauseDelay.value, 16)
        : effectivePauseDelay.value
      schedule(step, wait)
      return
    }

    setPhase('complete')
    options.onComplete?.()
  }

  function advanceWord() {
    const words = wordList.value
    if (words.length === 0) {
      setPhase('idle')
      return
    }
    wordIndex.value = (wordIndex.value + 1) % words.length
    charIndex.value = 0
    displayText.value = ''
    options.onWordChange?.({
      word: words[wordIndex.value] ?? '',
      index: wordIndex.value,
    })
    setPhase('typing')
    schedule(step, effectiveTypeSpeed.value)
  }

  function step() {
    const words = wordList.value
    if (words.length === 0) {
      clearTimer()
      displayText.value = ''
      setPhase('idle')
      return
    }

    const graphemes = graphemeList.value[wordIndex.value] ?? []

    if (phase.value === 'typing') {
      if (charIndex.value < graphemes.length) {
        charIndex.value += 1
        displayText.value = graphemes.slice(0, charIndex.value).join('')
        if (charIndex.value < graphemes.length) {
          schedule(step, effectiveTypeSpeed.value)
        } else {
          finishCurrentWord()
        }
      } else {
        finishCurrentWord()
      }
      return
    }

    if (phase.value === 'pausing') {
      setPhase('deleting')
      if (charIndex.value > 0) {
        schedule(step, effectiveDeleteSpeed.value)
      } else {
        advanceWord()
      }
      return
    }

    if (phase.value === 'deleting') {
      if (charIndex.value > 0) {
        charIndex.value -= 1
        displayText.value = graphemes.slice(0, charIndex.value).join('')
        if (charIndex.value > 0) {
          schedule(step, effectiveDeleteSpeed.value)
        } else {
          advanceWord()
        }
      } else {
        advanceWord()
      }
    }
  }

  function beginTyping(typeFirstImmediately: boolean) {
    if (disposed || !isActive.value || isPaused.value || wordList.value.length === 0) return

    if (!hasStarted) {
      hasStarted = true
      options.onStart?.()
    }

    setPhase('typing')
    if (typeFirstImmediately) {
      step()
    } else {
      schedule(step, effectiveTypeSpeed.value)
    }
  }

  function start() {
    if (disposed || !isActive.value) return
    if (wordList.value.length === 0) {
      clearTimer()
      displayText.value = ''
      setPhase('idle')
      return
    }

    if (reducedMotion.value) {
      applyReducedMotionStatic()
      return
    }

    if (isPaused.value) {
      if (!toValue(options.paused)) {
        resume()
      }
      return
    }
    if (phase.value === 'complete') return

    if (phase.value === 'idle') {
      if (effectiveDelay.value > 0 && !hasStarted) {
        schedule(() => beginTyping(true), effectiveDelay.value)
      } else {
        beginTyping(false)
      }
      return
    }

    if (phase.value === 'typing') {
      schedule(step, effectiveTypeSpeed.value)
    } else if (phase.value === 'pausing') {
      schedule(step, effectivePauseDelay.value)
    } else if (phase.value === 'deleting') {
      schedule(step, effectiveDeleteSpeed.value)
    }
  }

  function pause() {
    clearTimer()
    isPaused.value = true
  }

  function resume() {
    if (!isPaused.value || toValue(options.paused)) return
    isPaused.value = false
    if (isActive.value && phase.value !== 'complete') {
      start()
    }
  }

  function restart() {
    clearTimer()
    wordIndex.value = 0
    charIndex.value = 0
    displayText.value = ''
    hasStarted = false
    isPaused.value = Boolean(toValue(options.paused))
    setPhase('idle')

    if (!isActive.value) return
    if (reducedMotion.value) {
      applyReducedMotionStatic()
      return
    }
    if (!isPaused.value) {
      start()
    }
  }

  watch(
    () => Boolean(toValue(options.paused)),
    (nextPaused) => {
      if (nextPaused) pause()
      else resume()
    },
  )

  watch(wordsSignature, () => {
    restart()
  })

  watch(
    isActive,
    (active) => {
      if (active) {
        start()
      } else {
        clearTimer()
      }
    },
    { flush: 'sync' },
  )

  watch(reducedMotion, (prefersReduced) => {
    if (!isActive.value) return
    if (prefersReduced) {
      applyReducedMotionStatic()
    } else {
      restart()
    }
  })

  watch(isLoop, (loopEnabled) => {
    if (reducedMotion.value) {
      if (isActive.value) {
        applyReducedMotionStatic()
      }
      return
    }
    if (
      loopEnabled &&
      phase.value === 'complete' &&
      isActive.value &&
      !isPaused.value &&
      wordList.value.length > 0
    ) {
      setPhase('pausing')
      schedule(step, effectivePauseDelay.value)
    } else if (
      !loopEnabled &&
      phase.value === 'pausing' &&
      wordIndex.value >= wordList.value.length - 1
    ) {
      clearTimer()
      setPhase('complete')
      options.onComplete?.()
    }
  })

  watch(effectiveTypeSpeed, () => {
    if (timer !== undefined && phase.value === 'typing') {
      schedule(step, effectiveTypeSpeed.value)
    }
  })

  watch(effectiveDeleteSpeed, () => {
    if (timer !== undefined && phase.value === 'deleting') {
      schedule(step, effectiveDeleteSpeed.value)
    }
  })

  watch(effectivePauseDelay, () => {
    if (timer !== undefined && phase.value === 'pausing') {
      const wait = wordList.value.every((item) => item.length === 0)
        ? Math.max(effectivePauseDelay.value, 16)
        : effectivePauseDelay.value
      schedule(step, wait)
    }
  })

  if (isActive.value) {
    start()
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      disposed = true
      clearTimer()
    })
  }

  return {
    displayText: readonly(displayText),
    currentWord,
    wordIndex: readonly(wordIndex),
    phase: readonly(phase),
    isComplete,
    isPaused: readonly(isPaused),
    reducedMotion,
    start,
    pause,
    resume,
    restart,
  }
}
