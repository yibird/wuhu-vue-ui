import type { ComputedRef, Ref, StyleValue } from 'vue'

export type TypingAnimationCursorStyle = 'line' | 'block' | 'underscore'

export type TypingAnimationPhase = 'idle' | 'typing' | 'pausing' | 'deleting' | 'complete'

export type TypingAnimationClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

/** Semantic class names for TypingAnimation parts. */
export interface TypingAnimationClasses {
  /** Class names applied to the root element. */
  root?: TypingAnimationClassValue
  /** Class names applied to the text span. */
  text?: TypingAnimationClassValue
  /** Class names applied to the cursor element. */
  cursor?: TypingAnimationClassValue
}

/** Semantic inline styles for TypingAnimation parts. */
export interface TypingAnimationStyles {
  /** Inline styles applied to the root element. */
  root?: StyleValue
  /** Inline styles applied to the text span. */
  text?: StyleValue
  /** Inline styles applied to the cursor element. */
  cursor?: StyleValue
}

export interface TypingAnimationWordPayload {
  /** Full text of the word. */
  word: string
  /** Zero-based index of the word in the sequence. */
  index: number
}

export interface TypingAnimationProps {
  /**
   * Single string to animate. Ignored when `words` is non-empty.
   * Plain text passed in the default slot is also supported when neither
   * `words` nor `text` is provided.
   */
  text?: string
  /** Sequence of strings to type and delete in turn. */
  words?: string[]
  /** HTML tag name rendered as the root element. */
  as?: string
  /** Base typing interval in milliseconds per character. */
  duration?: number
  /** Typing speed in milliseconds per character. Overrides `duration` when set. */
  typeSpeed?: number
  /** Deleting speed in milliseconds per character. Defaults to half of typing speed. */
  deleteSpeed?: number
  /** Initial delay in milliseconds before the animation begins. */
  delay?: number
  /** Pause duration in milliseconds after finishing a word before deleting it. */
  pauseDelay?: number
  /** Whether to continuously loop through words. */
  loop?: boolean
  /** Start the animation only when the element enters the viewport. */
  startOnView?: boolean
  /** IntersectionObserver rootMargin used when `startOnView` is enabled. */
  viewportMargin?: string
  /** Whether to display the cursor. */
  showCursor?: boolean
  /** Whether the cursor blinks. */
  blinkCursor?: boolean
  /** Visual style of the typing cursor. */
  cursorStyle?: TypingAnimationCursorStyle
  /** Hide the cursor once a non-looping animation completes. */
  hideCursorOnComplete?: boolean
  /** Pause typing progress when true. */
  paused?: boolean
  /** Optional live-region politeness for assistive technology. */
  ariaLive?: 'off' | 'polite' | 'assertive'
  /** Semantic class names for internal parts. */
  classes?: TypingAnimationClasses
  /** Semantic inline styles for internal parts. */
  styles?: TypingAnimationStyles
}

export interface TypingAnimationSlotProps {
  /** Currently visible typed text. */
  displayText: string
  /** Full target word currently being typed or deleted. */
  currentWord: string
  /** Zero-based index of the current word. */
  wordIndex: number
  /** Current state machine phase. */
  phase: TypingAnimationPhase
  /** Whether a non-looping sequence has finished. */
  isComplete: boolean
  /** Whether the animation is currently paused. */
  isPaused: boolean
  /** Whether the cursor is currently visible. */
  isCursorVisible: boolean
}

export interface TypingAnimationExpose {
  /** Currently visible typed text. */
  displayText: Readonly<Ref<string>>
  /** Zero-based index of the current word. */
  wordIndex: Readonly<Ref<number>>
  /** Current state machine phase. */
  phase: Readonly<Ref<TypingAnimationPhase>>
  /** Whether a non-looping sequence has finished. */
  isComplete: ComputedRef<boolean>
  /** Whether the animation is currently paused. */
  isPaused: Readonly<Ref<boolean>>
  /** Start or resume the animation. */
  start: () => void
  /** Pause the animation at the current character. */
  pause: () => void
  /** Resume a paused animation. */
  resume: () => void
  /** Reset and replay the animation from the beginning. */
  restart: () => void
}
