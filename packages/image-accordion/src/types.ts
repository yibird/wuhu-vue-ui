import type { StyleValue, VNodeChild } from 'vue'

export type ImageAccordionClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

export interface ImageAccordionItem {
  /** Image URL rendered with `object-fit: cover`. */
  src: string
  /** Alternative text; also used as the panel button label. */
  alt?: string
}

/** Semantic class names for the accordion parts. */
export interface ImageAccordionClasses {
  root?: ImageAccordionClassValue
  item?: ImageAccordionClassValue
  image?: ImageAccordionClassValue
}

/** Semantic inline styles for the accordion parts. */
export interface ImageAccordionStyles {
  root?: StyleValue
  item?: StyleValue
  image?: StyleValue
}

export interface ImageAccordionProps {
  /** Images shown as panels, left to right. */
  items: ImageAccordionItem[]
  /** Gap between panels in pixels (0-20). Also caps the corner radius at 12px. */
  gap?: number
  /** Strip height. Number values are treated as pixels. */
  height?: number | string
  /** How much width the active panel claims, 0-100. */
  open?: number
  /** How far the expansion spreads to neighbouring panels, 0-100. */
  reach?: number
  /** Spring-like overshoot of the width transition, 0-100. */
  bounce?: number
  /** Accessible name of the strip. Defaults to `图片手风琴`. */
  ariaLabel?: string
  classes?: ImageAccordionClasses
  styles?: ImageAccordionStyles
}

export interface ImageAccordionItemSlotProps {
  item: ImageAccordionItem
  index: number
  active: boolean
}

export interface ImageAccordionSlots {
  /** Replaces the default image with custom panel content. */
  item?: (props: ImageAccordionItemSlotProps) => VNodeChild
}

export interface ImageAccordionEmits {
  /** A panel was activated by pointer or keyboard. */
  select: [item: ImageAccordionItem, index: number]
  /** The expanded panel changed, or collapsed to `null`. */
  change: [index: number | null]
}

export interface ImageAccordionExpose {
  /** Index of the expanded panel, or `null` when idle. */
  readonly activeIndex: number | null
  /** Collapse the expanded panel. */
  collapse: () => void
}
