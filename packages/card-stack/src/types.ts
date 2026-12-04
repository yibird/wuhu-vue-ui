import type { StyleValue, VNodeChild } from 'vue'

export type CardStackClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

export interface CardStackItem {
  /** Stable identity used for keyed stack rotation. */
  id?: string | number
  /** Author / headline shown at the top of the card. */
  name: string
  /** Secondary line below the name. */
  designation?: string
  /** Default body copy; replace it with the `card` slot for rich content. */
  content?: string
}

export interface CardStackClasses {
  root?: CardStackClassValue
  card?: CardStackClassValue
}

export interface CardStackStyles {
  root?: StyleValue
  card?: StyleValue
}

export interface CardStackProps {
  /** Cards in their initial stack order; the last one rotates to the front. */
  items: CardStackItem[]
  /** Vertical offset between stacked cards in pixels. */
  offset?: number
  /** Scale difference between stacked cards. */
  scaleFactor?: number
  /** Auto-rotation interval in milliseconds. */
  interval?: number
  /** Card width. Number values are treated as pixels. */
  width?: number | string
  /** Card height. Number values are treated as pixels. */
  height?: number | string
  /** Rotate automatically. Defaults to `true`. */
  autoplay?: boolean
  /** Pause auto-rotation while hovering or focusing inside the stack. */
  pauseOnHover?: boolean
  /** Accessible name of the stack. */
  ariaLabel?: string
  classes?: CardStackClasses
  styles?: CardStackStyles
}

export interface CardStackItemSlotProps {
  item: CardStackItem
  /** Position in the stack, `0` is the front card. */
  index: number
  active: boolean
}

export interface CardStackSlots {
  /** Replaces the default card body. */
  card?: (props: CardStackItemSlotProps) => VNodeChild
}

export interface CardStackEmits {
  /** The front card changed after a rotation. */
  change: [item: CardStackItem]
}

export interface CardStackExpose {
  /** Move the last card to the front immediately. */
  next: () => void
  /** Pause auto-rotation. */
  pause: () => void
  /** Resume auto-rotation. */
  resume: () => void
}
