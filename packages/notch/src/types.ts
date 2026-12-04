import type { Component, StyleValue } from 'vue'

export type NotchClassValue =
  | string
  | Record<string, boolean>
  | (string | Record<string, boolean>)[]

export type NotchIcon = string | Component

export interface NotchOption {
  id: string
  label: string
  /** Leading icon: an emoji/text string or a Vue component. */
  icon?: NotchIcon
}

export interface NotchItem {
  id: string
  /** Text shown on the trigger. */
  label: string
  icon?: NotchIcon
  options: NotchOption[]
  /** Controlled selected option id. */
  value?: string
  /** Initial selected option id for uncontrolled usage. */
  defaultValue?: string
  /** Per-group override of `showSelectedValue`. */
  showValue?: boolean
  /** Called after the selected option changes. */
  onChange?: (optionId: string, option: NotchOption) => void
}

export interface NotchClasses {
  wrapper?: NotchClassValue
  shell?: NotchClassValue
  trigger?: NotchClassValue
  panel?: NotchClassValue
  option?: NotchClassValue
}

export interface NotchStyles {
  wrapper?: StyleValue
  shell?: StyleValue
  trigger?: StyleValue
  panel?: StyleValue
  option?: StyleValue
}

export interface NotchProps {
  /** Groups shown in the bar. */
  items: NotchItem[]
  /** Pinned edge of the viewport. */
  position?: 'top' | 'bottom'
  /** Horizontal alignment inside the wrapper. */
  align?: 'start' | 'center' | 'end'
  /** Distance from the viewport edge in pixels. */
  offset?: number
  /** Show the selected option label inside each trigger. */
  showSelectedValue?: boolean
  /** Draw dotted dividers between groups. */
  showDividers?: boolean
  /** Close the panel after choosing an option. */
  closeOnSelect?: boolean
  /** Accent color used for the selected option. */
  accentColor?: string
  /** Play the entrance animation on mount. */
  reveal?: boolean
  /** Pin the bar to the viewport edge (`true`) or keep it inline. */
  fixed?: boolean
  ariaLabel?: string
  classes?: NotchClasses
  styles?: NotchStyles
}

export interface NotchEmits {
  change: [itemId: string, optionId: string, option: NotchOption]
}

export interface NotchExpose {
  /** Close the open panel. */
  close: () => void
  /** Open a specific group by id. */
  open: (itemId: string) => void
}
