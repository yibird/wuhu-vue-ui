import type { TooltipPlacement } from '@wuhu-vue-ui/tooltip'

export interface AnimatedTooltipItem {
  /** Stable identifier used as v-for key and active item tracking. */
  id: string | number
  /** Primary display name shown in the tooltip heading and avatar aria-label. */
  name: string
  /** Secondary subtitle such as role or title. */
  designation?: string
  /** Avatar image URL. Falls back to initials when omitted or failed to load. */
  image?: string
  /** Custom alt text for the avatar image. Defaults to `name`. */
  alt?: string
  /** Disable hover/focus activation and click selection for this item. */
  disabled?: boolean
  /** Optional consumer metadata preserved on events and slots. */
  meta?: Record<string, unknown>
}

export interface AnimatedTooltipProps {
  /** List of avatar items rendered in an overlapping stack. */
  items: AnimatedTooltipItem[]
  /** Avatar diameter in pixels. Defaults to `56`. */
  size?: number
  /** Horizontal overlap between adjacent avatars in pixels. Defaults to `16`. */
  overlap?: number
  /** Preferred tooltip placement. Defaults to `'top'`. */
  placement?: TooltipPlacement
  /** Distance between the avatar and floating tooltip in pixels. Defaults to `12`. */
  offset?: number
  /** Maximum spring tilt angle in degrees as the pointer sweeps across an avatar. Defaults to `18`. */
  maxRotate?: number
  /** Maximum horizontal spring shift in pixels as the pointer sweeps across an avatar. Defaults to `20`. */
  maxTranslateX?: number
  /** Show the dual gradient accent lines along the bottom edge of the tooltip. Defaults to `true`. */
  showGlow?: boolean
  /** Teleport target passed through to `@wuhu-vue-ui/tooltip`. Defaults to `'body'`. */
  teleportTo?: string | HTMLElement | false
}

export interface AnimatedTooltipItemSlotProps {
  item: AnimatedTooltipItem
  index: number
  active: boolean
}

export interface AnimatedTooltipSlots {
  /** Replace the avatar content inside each circular item button. */
  avatar?: (props: AnimatedTooltipItemSlotProps) => unknown
  /** Replace the content rendered inside the spring-animated tooltip card. */
  tooltip?: (props: AnimatedTooltipItemSlotProps) => unknown
}

export interface AnimatedTooltipEmits {
  select: [item: AnimatedTooltipItem, event: Event]
  'active-change': [item: AnimatedTooltipItem | null, index: number]
}
