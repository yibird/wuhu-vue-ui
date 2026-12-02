import { arrow, flip, offset, shift } from '@floating-ui/vue'
import type {
  MaybeReadonlyRefOrGetter,
  Middleware,
  MiddlewareData,
  Placement,
} from '@floating-ui/vue'

export type TooltipArrowStyle = {
  left?: string
  top?: string
}

const ARROW_PADDING = 8

/** Shared placement middleware so the component and directive stay in sync. */
export function createTooltipMiddleware(
  offsetValue: () => number,
  arrowElement?: MaybeReadonlyRefOrGetter<HTMLElement | null> | null,
): Middleware[] {
  const middleware: Middleware[] = [offset(() => offsetValue()), flip(), shift({ padding: 8 })]

  if (arrowElement) {
    middleware.push(arrow({ element: arrowElement, padding: ARROW_PADDING }))
  }

  return middleware
}

/**
 * Computes inline cross-axis coordinates for the arrow element while leaving
 * the main-axis side offset to CSS `[data-placement]` rules.
 */
export function getArrowStyles(
  placement: Placement,
  arrowData: MiddlewareData['arrow'] | undefined,
): TooltipArrowStyle {
  const side = placement.split('-')[0]

  if (side === 'top' || side === 'bottom') {
    return arrowData?.x != null ? { left: `${arrowData.x}px` } : {}
  }

  return arrowData?.y != null ? { top: `${arrowData.y}px` } : {}
}
