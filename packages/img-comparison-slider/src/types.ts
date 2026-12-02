import type { StyleValue } from 'vue'

export type ComparisonDirection = 'horizontal' | 'vertical'

export type ComparisonClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

/** Semantic class names for the slider parts. */
export interface ImageComparisonSliderClasses {
  root?: ComparisonClassValue
  before?: ComparisonClassValue
  after?: ComparisonClassValue
  image?: ComparisonClassValue
  handle?: ComparisonClassValue
  line?: ComparisonClassValue
  knob?: ComparisonClassValue
}

/** Semantic inline styles for the slider parts. */
export interface ImageComparisonSliderStyles {
  root?: StyleValue
  before?: StyleValue
  after?: StyleValue
  image?: StyleValue
  handle?: StyleValue
  line?: StyleValue
  knob?: StyleValue
}

/**
 * Only dragging the handle (divider line or knob) or using keyboard arrows
 * updates the comparison position. Clicking the image area does not move the
 * divider or steal focus from slot content. Add `data-w-comparison-ignore` to
 * custom interactive elements inside the `handle` slot that should keep their
 * own pointer behavior.
 */
export interface ImageComparisonSliderProps {
  /** Accessible name of the slider. Defaults to `图片对比滑块`. */
  ariaLabel?: string
  /** Position of the divider, as a percentage from 0 to 100. Supports `v-model:value`. */
  value?: number
  /** Before image URL. Can be replaced by the `before` slot. */
  before?: string
  /** After image URL. Can be replaced by the `after` slot. */
  after?: string
  /** Horizontal moves left/right; vertical moves top/bottom. */
  direction?: ComparisonDirection
  /** Disable mouse, touch and keyboard interaction. */
  disabled?: boolean
  /** CSS aspect-ratio value. Set to "auto" when the container has a fixed height. */
  aspectRatio?: string | number
  /** Keyboard arrow increment, as a percentage. */
  keyboardStep?: number
  /** Semantic class names for the slider parts. */
  classes?: ImageComparisonSliderClasses
  /** Semantic inline styles for the slider parts. */
  styles?: ImageComparisonSliderStyles
}

export interface ImageComparisonSliderSlotProps {
  position: number
  direction: ComparisonDirection
}

export interface ImageComparisonSliderEmits {
  'update:value': [value: number]
  /** Emitted continuously while dragging. */
  change: [value: number]
  dragstart: [value: number]
  dragend: [value: number]
  error: [side: 'before' | 'after', event: Event]
}
