import type { StyleValue, VNode } from 'vue'

export type ContextMenuKey = string | number
export type ContextMenuSize = 'large' | 'medium' | 'small'

/** Class value accepted by the semantic `classes` APIs. */
export type ContextMenuClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

export interface ContextMenuClasses {
  /** Root menu panel. */
  root?: ContextMenuClassValue
  /** Nested submenu panel. */
  submenu?: ContextMenuClassValue
  /** Every actionable item. */
  item?: ContextMenuClassValue
  /** Icon wrapper inside an item. */
  icon?: ContextMenuClassValue
  /** Label inside an item. */
  label?: ContextMenuClassValue
  /** Suffix slot at the end of an item. */
  suffix?: ContextMenuClassValue
  /** Submenu arrow indicator at the end of a parent item. */
  arrow?: ContextMenuClassValue
  /** Divider line. */
  divider?: ContextMenuClassValue
}

export interface ContextMenuStyles {
  root?: StyleValue
  submenu?: StyleValue
  item?: StyleValue
  icon?: StyleValue
  label?: StyleValue
  suffix?: StyleValue
  arrow?: StyleValue
  divider?: StyleValue
}

export interface ContextMenuActionItem {
  /** Defaults to `'item'`. */
  type?: 'item'
  /** Stable, unique identifier. */
  key: ContextMenuKey
  label: string
  /** Leading virtual node, rendered inside a fixed-size icon slot. */
  icon?: VNode
  /** Trailing virtual node, rendered on the right side of the item. */
  suffix?: VNode
  disabled?: boolean
  danger?: boolean
  /**
   * Optional nested submenu items. When non-empty, this item acts as a submenu
   * trigger and opens a child panel on hover or keyboard navigation instead of
   * emitting `select`.
   */
  children?: ContextMenuItem[]
}

export interface ContextMenuDividerItem {
  type: 'divider'
  key?: ContextMenuKey
}

export type ContextMenuItem = ContextMenuActionItem | ContextMenuDividerItem

/**
 * Items can be provided directly or lazily resolved once per opening.
 */
export type ContextMenuItems = ContextMenuItem[] | (() => ContextMenuItem[])

export interface ContextMenuOpenDetails {
  /** Clamped viewport coordinates. */
  x: number
  y: number
}

export interface ContextMenuSelectDetails {
  item: ContextMenuItem
}

export interface ContextMenuProps {
  /** Actions, group headings, separators and nested submenus. */
  items?: ContextMenuItems
  /** Controlled visibility. Omit for imperative internal state. */
  open?: boolean
  /** Menu size preset (`'large' | 'medium' | 'small'`). Defaults to `'medium'`. */
  size?: ContextMenuSize
  /** Close after selecting an action. Defaults to true. */
  closeOnSelect?: boolean
  /** Restore focus on Escape, selection and Tab. Defaults to true. */
  restoreFocus?: boolean
  /** Teleport target for the menu panels. Pass `false` to render in place. Defaults to `'body'`. */
  teleportTo?: string | HTMLElement | false
  /** Semantic class names. */
  classes?: ContextMenuClasses
  /** Semantic inline styles. */
  styles?: ContextMenuStyles
}

export interface ContextMenuExpose {
  /**
   * Open at the pointer coordinates of a mouse event. Native menu is
   * preserved (no `preventDefault`) when the menu cannot open.
   */
  open: (event: MouseEvent, trigger?: HTMLElement | null) => boolean
  close: () => void
  /** Focus the menu panel for keyboard navigation. */
  focus: () => void
  readonly isOpen: boolean
}
