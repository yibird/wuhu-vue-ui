export type TooltipPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end'

export interface TooltipProps {
  /** Text content. The `content` slot takes precedence when provided. */
  content?: string
  /** Preferred placement; Floating UI flips it when there is not enough space. */
  placement?: TooltipPlacement
  /** Distance from the reference element, in pixels. */
  offset?: number
  /** Show the directional triangle arrow pointing to the trigger. Defaults to `true`. */
  arrow?: boolean
  /** Delay before showing, in milliseconds. */
  showDelay?: number
  /** Delay before hiding, in milliseconds. */
  hideDelay?: number
  /** Keep the tooltip closed and ignore trigger events. */
  disabled?: boolean
  /** Controlled visibility. When omitted the trigger manages the state. */
  open?: boolean
  /**
   * Position against an external element instead of wrapping the default slot.
   * Anchor mode renders only the floating layer; mount it conditionally.
   */
  anchor?: HTMLElement | null
  /** Teleport target. Pass `false` to disable teleporting and render in place. Defaults to `'body'`. */
  teleportTo?: string | HTMLElement | false
}

export interface TooltipContentSlotProps {
  content?: string
}

export interface TooltipDirectiveOptions {
  content: string
  placement?: TooltipPlacement
  offset?: number
  /** Show the directional triangle arrow pointing to the host element. Defaults to `true`. */
  arrow?: boolean
  showDelay?: number
  hideDelay?: number
  disabled?: boolean
}

export type TooltipDirectiveValue = string | TooltipDirectiveOptions | null | undefined | false
