import type { Component, VNode } from 'vue'

export type RadialMenuKey = string | number
export type RadialMenuTrigger = 'contextmenu' | 'click' | 'manual'
export type RadialMenuTheme = 'auto' | 'light' | 'dark'
export type RadialMenuSize = 'large' | 'medium' | 'small'

export interface RadialMenuItem {
  /** Unique identifier within its ring. */
  key: RadialMenuKey
  /** Display label inside the sector and center hub. */
  label: string
  /** Secondary hint displayed above the title in the center hub. */
  description?: string
  /** Icon rendered inside the sector (VNode, Vue component, or short text/emoji). */
  icon?: VNode | Component | string
  /** Custom icon accent color when the sector is inactive. */
  iconColor?: string
  /** Solid swatch fill color (ideal for secondary color-picker rings). */
  swatch?: string
  /** Displays a selected checkmark inside swatch or sub-ring items. */
  checked?: boolean
  /** Custom keyboard shortcut badge (defaults to `'1'`–`'9'` on primary items). */
  shortcut?: string
  /** Disables interaction on this sector. */
  disabled?: boolean
  /** Secondary outer-ring items expanded around this sector when active. */
  children?: RadialMenuItem[]
  /** Optional consumer payload passed through on `select`. */
  data?: unknown
}

export interface RadialMenuProps {
  /** Primary ring items (typically 3–8 sectors). */
  items: RadialMenuItem[]
  /** Controlled open state (`v-model:open`). */
  open?: boolean
  /** Center X coordinate in viewport pixels when opened in controlled mode. */
  x?: number
  /** Center Y coordinate in viewport pixels when opened in controlled mode. */
  y?: number
  /** How the wrapped default slot opens the wheel. Defaults to `'contextmenu'`. */
  trigger?: RadialMenuTrigger
  /** Render inline inside normal document flow instead of a fixed overlay. */
  inline?: boolean
  /** Wheel size preset (`'large' | 'medium' | 'small'`). Defaults to `'medium'`. */
  size?: RadialMenuSize
  /** Custom diameter of the center hub in pixels (overrides `size` preset). */
  hubSize?: number
  /** Custom radial thickness of the outer secondary sub-ring in pixels (overrides `size` preset). */
  subRingWidth?: number
  /** Linear pixel gap between adjacent sectors and rings. Defaults to `4`. */
  gap?: number
  /** Corner radius of each annular sector in pixels. Defaults to `10`. */
  cornerRadius?: number
  /** Center angle of the first primary sector in degrees (`-90` = top). Defaults to `-90`. */
  startAngle?: number
  /** Key of a primary item to activate initially (useful in `inline` mode). */
  defaultActiveKey?: RadialMenuKey
  /** Show numeric shortcut corner badges (`1`–`9`) and enable number-key triggers. */
  showShortcuts?: boolean
  /** Close the menu automatically after selecting a leaf item. Defaults to `true`. */
  closeOnSelect?: boolean
  /** Default title shown in the center hub when no sector is active. */
  defaultTitle?: string
  /** Default subtitle shown in the center hub when no sector is active. */
  defaultDescription?: string
  /** Visual theme override (`'auto'` follows app theme / `prefers-color-scheme`). */
  theme?: RadialMenuTheme
  /** Teleport target for the floating menu overlay (`false` renders in place). */
  teleportTo?: string | HTMLElement | false
}

export interface RadialMenuOpenDetails {
  x: number
  y: number
}

export interface RadialMenuSelectDetails {
  item: RadialMenuItem
  parent?: RadialMenuItem
  /** Ancestor chain from root to the selected item (inclusive). */
  path: RadialMenuItem[]
}

export interface RadialMenuActiveDetails {
  item: RadialMenuItem | null
  subItem: RadialMenuItem | null
}

export interface RadialMenuHubSlotProps {
  activeItem: RadialMenuItem | null
  activeSubItem: RadialMenuItem | null
  title: string
  description: string
  canGoBack: boolean
  depth: number
  breadcrumb: RadialMenuItem[]
  goBack: () => void
  close: () => void
}

export interface RadialMenuItemSlotProps {
  item: RadialMenuItem
  index: number
  active: boolean
  hasChildren: boolean
}

export interface RadialMenuSubItemSlotProps {
  item: RadialMenuItem
  parent: RadialMenuItem
  index: number
  active: boolean
  hasChildren: boolean
}

export interface RadialMenuExpose {
  open: (position?: { x: number; y: number }) => void
  openAtEvent: (event: MouseEvent) => void
  close: () => void
  goBack: () => boolean
  resetLevel: () => void
}
