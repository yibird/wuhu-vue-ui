/**
 * Built-in presets. Each preset ships enter / leave / move transitions so
 * reordering and filtering the list both stay animated.
 */
export type MotionGroupAnimation =
  | 'fade'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'flip'
  | 'bounce'

/** Layout direction used when pinning leaving items. */
export type MotionGroupDirection = 'horizontal' | 'vertical'

/** Named spring physics presets tuned for interactive list and layout motion. */
export type MotionGroupSpringPreset = 'default' | 'gentle' | 'snappy' | 'bouncy'

/** Physical spring parameters (`stiffness`, `damping`, `mass`). */
export interface MotionGroupSpringConfig {
  /** Spring stiffness (tension). Higher values snap faster. Defaults to `360`. */
  stiffness?: number
  /** Damping coefficient. Lower values create more oscillation. Defaults to `30`. */
  damping?: number
  /** Simulated mass of the moving item. Defaults to `1`. */
  mass?: number
}

/** Spring physics mode: `true`/preset/config enables interruptible spring motion; `false` uses CSS easing. */
export type MotionGroupSpring = boolean | MotionGroupSpringPreset | MotionGroupSpringConfig

export interface MotionGroupProps {
  /** Animation preset. Defaults to `fade`. */
  animation?: MotionGroupAnimation
  /** Layout direction for pinned leaving items. Defaults to `vertical`. */
  direction?: MotionGroupDirection
  /** Tag of the rendered wrapper. Defaults to `div`. */
  tag?: string
  /** Animate the first render as well. */
  appear?: boolean
  /** Enter / leave duration in milliseconds. */
  duration?: number
  /** Move duration in milliseconds. Defaults to `duration`. */
  moveDuration?: number
  /**
   * Physics-based spring easing and velocity-preserving interruptible layout
   * animation. Defaults to `'default'`. Set `false` to use classic CSS easing.
   */
  spring?: MotionGroupSpring
  /**
   * Take leaving items out of the document flow so the remaining items can
   * slide into place immediately. Enabled by default.
   */
  absoluteLeave?: boolean
  /** Disable all transitions while keeping the list functional. */
  disabled?: boolean
}
