import type { Component, StyleValue, VNodeChild } from 'vue'

export type CommandMenuKey = string | number

export type CommandMenuClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

export type CommandMenuCloseReason = 'escape' | 'backdrop' | 'select' | 'api'

/** Semantic class names for the modal command menu's internal parts. */
export interface CommandMenuClasses {
  overlay?: CommandMenuClassValue
  backdrop?: CommandMenuClassValue
  panel?: CommandMenuClassValue
  /** Wrapper rendered only when the `header` slot is used. */
  header?: CommandMenuClassValue
  search?: CommandMenuClassValue
  input?: CommandMenuClassValue
  clear?: CommandMenuClassValue
  list?: CommandMenuClassValue
  group?: CommandMenuClassValue
  groupLabel?: CommandMenuClassValue
  item?: CommandMenuClassValue
  empty?: CommandMenuClassValue
  footer?: CommandMenuClassValue
}

/** Semantic inline styles for the modal command menu's internal parts. */
export interface CommandMenuStyles {
  overlay?: StyleValue
  backdrop?: StyleValue
  panel?: StyleValue
  /** Wrapper rendered only when the `header` slot is used. */
  header?: StyleValue
  search?: StyleValue
  input?: StyleValue
  clear?: StyleValue
  list?: StyleValue
  group?: StyleValue
  groupLabel?: StyleValue
  item?: StyleValue
  empty?: StyleValue
  footer?: StyleValue
}

/**
 * Icons follow the component library's inline-SVG convention: pass a Vue
 * component (its root receives sizing/colour from the menu) or a short text
 * glyph for simple cases.
 */
export type CommandMenuIcon = Component | string

export interface CommandMenuItem {
  /** Stable, unique identifier used for selection and `v-model:value`. */
  key: CommandMenuKey
  /** Primary text displayed and searched. */
  label: string
  /** Optional supporting text displayed below the label and searched. */
  description?: string
  /** Optional group name. Items sharing a group are rendered together. */
  group?: string
  /** Optional icon component or short text glyph. */
  icon?: CommandMenuIcon
  /** Extra search terms (aliases, translations, pinyin, etc.). */
  keywords?: string[]
  /** Keyboard shortcut hint. Purely presentational. */
  shortcut?: string
  /** Disabled items are rendered but skipped by navigation and selection. */
  disabled?: boolean
}

/** Custom matcher invoked with the normalized (trimmed, lowercased) query. */
export type CommandMenuFilter = (item: CommandMenuItem, query: string) => boolean

export interface CommandMenuProps {
  /** Commands to display. The array is never mutated. */
  items: CommandMenuItem[]
  /** Currently selected item key. Supports `v-model:value`. */
  value?: CommandMenuKey
  /**
   * Controlled visibility. Omit for imperative internal state.
   * Supports `v-model:open`.
   */
  open?: boolean
  /** Forwarded to the `header` slot only; no default header UI is rendered. */
  description?: string
  /** Search input placeholder. */
  placeholder?: string
  /** Filter items as the user types. When false, every item stays visible. */
  filterable?: boolean
  /**
   * Custom matcher for the normalized (trimmed, lowercased) query. Return
   * `true` to keep the item. When omitted, label, description and keywords
   * are matched with case-insensitive token search.
   */
  filter?: CommandMenuFilter
  /** Disable the panel, search and navigation. */
  disabled?: boolean
  /** Close after selecting a command. Defaults to true. */
  closeOnSelect?: boolean
  /** Panel width. Numbers are pixels. Defaults to 500. */
  width?: string | number
  /** Panel height. Numbers are pixels. Defaults to auto, capped by max-height. */
  height?: string | number
  /** Maximum height of the scrollable result list. Numbers are pixels. Defaults to 320. */
  maxHeight?: string | number
  /** Virtualize long result lists with `@tanstack/vue-virtual`. Defaults to `false`. */
  virtual?: boolean
  /** Overlay stacking order. Defaults to 1001. */
  zIndex?: number | string
  /** Teleport target. Pass `false` to disable teleporting and render in place. Defaults to `'body'`. */
  teleportTo?: string | HTMLElement | false
  /** Semantic class names for internal parts. */
  classes?: CommandMenuClasses
  /** Semantic inline styles for internal parts. */
  styles?: CommandMenuStyles
}

export interface CommandMenuHeaderSlotProps {
  description?: string
  close: () => void
}

/** Slot props for customizing a single command row. */
export interface CommandMenuItemSlotProps {
  item: CommandMenuItem
  /** Zero-based index in the current visible result list. */
  index: number
  /** Whether the row is the keyboard/pointer active row. */
  active: boolean
  /** Whether the row matches `v-model:value`. */
  selected: boolean
  disabled: boolean
  /** Selects this row and emits `update:value` / `select`. */
  select: () => void
}

/** Slot props for the empty result state. */
export interface CommandMenuEmptySlotProps {
  /** Current raw search query. */
  query: string
}

export interface CommandMenuFooterSlotProps {
  close: () => void
}

export interface CommandMenuSlots {
  header?: (props: CommandMenuHeaderSlotProps) => VNodeChild
  item?: (props: CommandMenuItemSlotProps) => VNodeChild
  empty?: (props: CommandMenuEmptySlotProps) => VNodeChild
  footer?: (props: CommandMenuFooterSlotProps) => VNodeChild
}

export interface CommandMenuExpose {
  /** Request opening. In controlled mode this only emits `update:open`. */
  open: () => void
  close: (reason?: CommandMenuCloseReason) => void
  /** Focus the search input, or the panel when disabled. */
  focus: () => void
  /** Clear the current search query. */
  clearSearch: () => void
  readonly isOpen: boolean
}
