export interface FloatingPosition {
  x: number
  y: number
  placement: 'bottom' | 'top'
}

export interface ComputeFloatingOptions {
  offset?: number
  margin?: number
  align?: 'start' | 'end'
}

/**
 * Computes fixed viewport coordinates anchored to a toolbar trigger so floating
 * menus and pickers are never clipped by `overflow: hidden` ancestors or screen edges.
 */
export function computeFloatingPosition(
  anchor: HTMLElement,
  floating: HTMLElement,
  options: ComputeFloatingOptions = {},
): FloatingPosition {
  const offset = options.offset ?? 6
  const margin = options.margin ?? 8
  const align = options.align ?? 'start'

  const anchorRect = anchor.getBoundingClientRect()
  const floatingRect = floating.getBoundingClientRect()
  const vw = typeof window === 'undefined' ? 0 : window.innerWidth
  const vh = typeof window === 'undefined' ? 0 : window.innerHeight

  const width = floatingRect.width || floating.offsetWidth || 200
  const height = floatingRect.height || floating.offsetHeight || 160

  const desiredX = align === 'end' ? anchorRect.right - width : anchorRect.left
  const maxX = Math.max(margin, vw - width - margin)
  const x = Math.min(maxX, Math.max(margin, desiredX))

  const spaceBelow = vh - anchorRect.bottom - offset - margin
  const spaceAbove = anchorRect.top - offset - margin

  let placement: 'bottom' | 'top' = 'bottom'
  let rawY = anchorRect.bottom + offset

  if (height > spaceBelow && (height <= spaceAbove || spaceAbove > spaceBelow)) {
    placement = 'top'
    rawY = anchorRect.top - offset - height
  }

  const maxY = Math.max(margin, vh - height - margin)
  const y = Math.min(maxY, Math.max(margin, rawY))

  return { x: Math.round(x), y: Math.round(y), placement }
}
