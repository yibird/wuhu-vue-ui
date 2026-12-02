import type { CSSProperties, Ref } from 'vue'

export type TextAnimateBy = 'text' | 'word' | 'character' | 'line'

export type TextAnimatePreset =
  | 'fadeIn'
  | 'blurIn'
  | 'blurInUp'
  | 'blurInDown'
  | 'slideUp'
  | 'slideDown'
  | 'slideLeft'
  | 'slideRight'
  | 'scaleUp'
  | 'scaleDown'

export type TextAnimateTag = keyof HTMLElementTagNameMap | (string & {})

export interface TextAnimateProps {
  /**
   * Text content to animate. When omitted, plain text is extracted from the
   * default slot.
   */
  text?: string
  /**
   * Built-in entrance animation preset. Defaults to `'fadeIn'`.
   */
  animation?: TextAnimatePreset
  /**
   * Granularity used to split the text into animated segments.
   * Defaults to `'word'`.
   */
  by?: TextAnimateBy
  /**
   * Root HTML element tag. Defaults to `'p'`.
   */
  as?: TextAnimateTag
  /**
   * Initial delay before the animation starts, in seconds. Defaults to `0`.
   */
  delay?: number
  /**
   * Animation duration in seconds. When `stagger` is omitted and multiple
   * segments exist, controls the total stagger spread across segments;
   * otherwise controls each segment's animation duration. Defaults to `0.3`.
   */
  duration?: number
  /**
   * Explicit stagger interval between consecutive segments, in seconds.
   * When omitted, automatically distributes `duration` evenly across segments.
   */
  stagger?: number
  /**
   * Trigger the animation when the element enters the viewport via
   * `IntersectionObserver`. Defaults to `true`.
   */
  startOnView?: boolean
  /**
   * When `startOnView` is `true`, play the animation only the first time the
   * element enters the viewport. Defaults to `false`.
   */
  once?: boolean
  /**
   * `IntersectionObserver` root margin when `startOnView` is `true`.
   * Defaults to `'0px'`.
   */
  rootMargin?: string
  /**
   * `IntersectionObserver` visibility threshold when `startOnView` is `true`.
   * Defaults to `0`.
   */
  threshold?: number | number[]
  /**
   * Render a screen-reader-only copy of the unbroken text and mark visual
   * animated segments `aria-hidden="true"`. Defaults to `true`.
   */
  accessible?: boolean
  /**
   * Optional CSS easing function override for segment animations.
   */
  easing?: string
  /**
   * Disable animation and render the text immediately in its final state.
   * Defaults to `false`.
   */
  disabled?: boolean
  /**
   * Extra class name(s) applied to each animated segment element.
   */
  segmentClass?: string | string[] | Record<string, boolean>
  /**
   * Extra inline styles applied to each animated segment element.
   */
  segmentStyle?: CSSProperties
}

export interface TextAnimateSegment {
  /** Stable key for list rendering. */
  key: string
  /** Text content of this token. */
  text: string
  /** Token kind: animated segment, preserved whitespace, or explicit line break. */
  kind: 'segment' | 'space' | 'break'
  /** Zero-based index among animated segments (`-1` for whitespace/break tokens). */
  animateIndex: number
}

export interface TextAnimateSegmentSlotProps {
  /** Segment text content. */
  segment: string
  /** Zero-based index among animated segments. */
  index: number
  /** Total number of animated segments. */
  total: number
  /** Active splitting granularity. */
  by: TextAnimateBy
}

export interface TextAnimateExpose {
  /** Replay the entrance animation from the beginning. */
  replay: () => void
  /** Whether the animation is currently active. */
  isActive: Readonly<Ref<boolean>>
  /** Whether the current animation run has completed. */
  isComplete: Readonly<Ref<boolean>>
}
