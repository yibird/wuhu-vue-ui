import type { ComputedRef, StyleValue } from 'vue'

export interface LensPosition {
  /** Horizontal offset in pixels relative to the container's left edge. */
  x: number
  /** Vertical offset in pixels relative to the container's top edge. */
  y: number
}

export type LensClassValue = string | Record<string, boolean> | (string | Record<string, boolean>)[]

/** Semantic class names for Lens parts. */
export interface LensClasses {
  /** Class names applied to the root container. */
  root?: LensClassValue
  /** Class names applied to the base content wrapper. */
  content?: LensClassValue
  /** Class names applied to the masked lens overlay layer. */
  lens?: LensClassValue
  /** Class names applied to the scaled zoom wrapper inside the lens. */
  zoom?: LensClassValue
  /** Class names applied to the circular lens rim highlight. */
  ring?: LensClassValue
}

/** Semantic inline styles for Lens parts. */
export interface LensStyles {
  /** Inline styles applied to the root container. */
  root?: StyleValue
  /** Inline styles applied to the base content wrapper. */
  content?: StyleValue
  /** Inline styles applied to the masked lens overlay layer. */
  lens?: StyleValue
  /** Inline styles applied to the scaled zoom wrapper inside the lens. */
  zoom?: StyleValue
  /** Inline styles applied to the circular lens rim highlight. */
  ring?: StyleValue
}

export interface LensProps {
  /** Magnification factor of the zoomed content inside the lens. */
  zoomFactor?: number
  /** Diameter of the circular lens in pixels. */
  lensSize?: number
  /**
   * Controlled center coordinates of the lens in pixels.
   * Supports `v-model:position`, and also fixes the lens coordinates in `isStatic` mode.
   */
  position?: LensPosition
  /**
   * Initial resting coordinates of the lens in pixels.
   * When provided, the lens is shown at this position until the pointer enters,
   * tracks the pointer while hovering, and returns here on pointer leave.
   */
  defaultPosition?: LensPosition
  /** Lock the lens to a fixed position instead of following pointer movement. */
  isStatic?: boolean
  /** Controlled hovering state. Supports `v-model:hovering`. */
  hovering?: boolean
  /** Reveal/hide transition duration in seconds. */
  duration?: number
  /** CSS color value used inside the radial-gradient lens mask. */
  lensColor?: string
  /** Whether to render the subtle optical rim around the circular lens. */
  showRing?: boolean
  /** Accessible label for the lens container region. */
  ariaLabel?: string
  /** Disable pointer and keyboard interaction and hide the lens. */
  disabled?: boolean
  /** Distance in pixels moved per arrow key press (4x when holding Shift). */
  keyboardStep?: number
  /** Semantic class names for internal parts. */
  classes?: LensClasses
  /** Semantic inline styles for internal parts. */
  styles?: LensStyles
}

export interface LensSlotProps {
  /** Whether the lens is currently visible. */
  active: boolean
  /** Whether the pointer is currently hovering over the container. */
  hovering: boolean
  /** Current lens center coordinates in pixels. */
  position: LensPosition
  /** Effective magnification factor. */
  zoomFactor: number
  /** Effective circular lens diameter in pixels. */
  lensSize: number
}

export interface LensExpose {
  /** Whether the lens is currently visible. */
  isActive: ComputedRef<boolean>
  /** Whether the pointer is currently hovering over the container. */
  isHovering: ComputedRef<boolean>
  /** Current lens center coordinates in pixels. */
  position: ComputedRef<LensPosition>
  /** Programmatically update the lens coordinates. */
  setPosition: (position: LensPosition) => void
  /** Show the lens, optionally moving it to the given coordinates. */
  show: (position?: LensPosition) => void
  /** Hide the lens until the next interaction. */
  hide: () => void
  /** Move keyboard focus to the lens container. */
  focus: () => void
}
