import type { StyleValue, VNodeChild } from 'vue'

export type FocusCardsClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

export interface FocusCardItem {
  /** Stable identity; falls back to the title. */
  id?: string | number
  /** Title shown in the bottom overlay. */
  title: string
  /** Image URL. */
  src: string
  /** Alternative text; defaults to the title. */
  alt?: string
}

export interface FocusCardsClasses {
  root?: FocusCardsClassValue
  card?: FocusCardsClassValue
  image?: FocusCardsClassValue
  overlay?: FocusCardsClassValue
}

export interface FocusCardsStyles {
  root?: StyleValue
  card?: StyleValue
  image?: StyleValue
  overlay?: StyleValue
}

export interface FocusCardsProps {
  /** Cards rendered left to right. */
  cards: FocusCardItem[]
  /** Column count on wide screens. */
  columns?: number
  /** Grid gap in pixels. */
  gap?: number
  /** Card height. Number values are treated as pixels. */
  height?: number | string
  /** Accessible name of the grid. */
  ariaLabel?: string
  classes?: FocusCardsClasses
  styles?: FocusCardsStyles
}

export interface FocusCardsItemSlotProps {
  card: FocusCardItem
  index: number
  focused: boolean
}

export interface FocusCardsSlots {
  /** Replaces the default image and title overlay. */
  card?: (props: FocusCardsItemSlotProps) => VNodeChild
}

export interface FocusCardsEmits {
  /** A card was activated by click, Enter or Space. */
  select: [card: FocusCardItem, index: number]
  /** The focused card changed, or cleared on pointer / focus exit. */
  change: [index: number | null]
}

export interface FocusCardsExpose {
  /** Index of the focused card, or `null`. */
  readonly focusedIndex: number | null
  /** Clear the focused card. */
  blur: () => void
}
