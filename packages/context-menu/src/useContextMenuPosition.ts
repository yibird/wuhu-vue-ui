import { clampToViewport } from '@wuhu-vue-ui/core'

export interface MenuPosition {
  x: number
  y: number
}

export type SubmenuSide = 'right' | 'left'

export interface SubmenuPlacement {
  x: number
  y: number
  side: SubmenuSide
}

const VIEWPORT_MARGIN = 8
const SUBMENU_SIDE_GAP = 4
/** Vertical offset so the first submenu item aligns cleanly with its parent row. */
const SUBMENU_ALIGN_OFFSET = 5

export function anchorPointFromElement(trigger: HTMLElement | null): MenuPosition {
  const rect = trigger?.getBoundingClientRect()
  if (!rect) return { x: 0, y: 0 }
  return { x: rect.left, y: rect.bottom }
}

/**
 * Clamp root menu coordinates using layout size (`offsetWidth`/`offsetHeight`)
 * so an active enter scale transition never under-measures the panel.
 */
export function clampRootMenuPosition(point: MenuPosition, menu: HTMLElement): MenuPosition {
  if (typeof window === 'undefined') return point
  return clampToViewport(point.x, point.y, {
    width: menu.offsetWidth,
    height: menu.offsetHeight,
  })
}

/**
 * Position a nested submenu beside its trigger item, flipping horizontally to
 * the left when the right side would overflow and clamping vertically within
 * the viewport.
 */
export function computeSubmenuPlacement(
  triggerRect: DOMRect,
  submenuSize: { width: number; height: number },
): SubmenuPlacement {
  if (typeof window === 'undefined') {
    return {
      x: triggerRect.right + SUBMENU_SIDE_GAP,
      y: triggerRect.top - SUBMENU_ALIGN_OFFSET,
      side: 'right',
    }
  }

  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = submenuSize.width
  const height = submenuSize.height

  const rightX = triggerRect.right + SUBMENU_SIDE_GAP
  const leftX = triggerRect.left - width - SUBMENU_SIDE_GAP

  let side: SubmenuSide = 'right'
  let x = rightX

  if (rightX + width > vw - VIEWPORT_MARGIN && leftX >= VIEWPORT_MARGIN) {
    side = 'left'
    x = leftX
  } else {
    x = Math.max(VIEWPORT_MARGIN, Math.min(rightX, vw - width - VIEWPORT_MARGIN))
  }

  const rawY = triggerRect.top - SUBMENU_ALIGN_OFFSET
  const y = Math.max(VIEWPORT_MARGIN, Math.min(rawY, vh - height - VIEWPORT_MARGIN))

  return { x, y, side }
}
