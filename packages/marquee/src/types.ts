export type MarqueeDirection = 'left' | 'right' | 'up' | 'down'

export interface MarqueeProps {
  /**
   * Scroll direction. `left` / `right` run horizontally, `up` / `down`
   * vertically. Defaults to `left`.
   */
  direction?: MarqueeDirection
  /**
   * Duration of one loop. A number is treated as seconds; a string is passed
   * through as a CSS time (for example `20s` or `1500ms`). Defaults to `40`.
   */
  duration?: number | string
  /**
   * Gap between items. A number is treated as pixels; a string is passed
   * through as a CSS length. Defaults to `16`.
   */
  gap?: number | string
  /**
   * Minimum number of content copies. The component adds copies when the
   * content is narrower than the viewport so the loop never shows a gap.
   * Defaults to `4`.
   */
  repeat?: number
  /** Pause the animation while the pointer is over the marquee. */
  pauseOnHover?: boolean
}
