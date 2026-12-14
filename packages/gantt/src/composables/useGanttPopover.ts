import { clamp, useDismissable, type ViewportSize } from '@wuhu-vue-ui/core'
import { computed, nextTick, onScopeDispose, ref, shallowRef, watch, type ComputedRef } from 'vue'
import type { GanttRow } from '../types'

export type GanttPopoverPlacement = 'bottom' | 'top'

export interface GanttPopoverState {
  rowKey: string
  anchor: HTMLElement
  x: number
  y: number
  placement: GanttPopoverPlacement
}

export interface ComputePopoverPositionOptions {
  offset?: number
  margin?: number
  viewport?: ViewportSize
}

export interface PopoverRectLike {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
}

/**
 * Positions the task detail popover below the anchor by default, flipping above
 * when vertical space below is insufficient and clamping within viewport bounds.
 */
export function computePopoverPosition(
  anchorRect: PopoverRectLike,
  popoverSize: ViewportSize,
  options: ComputePopoverPositionOptions = {},
): { x: number; y: number; placement: GanttPopoverPlacement } {
  const offset = options.offset ?? 8
  const margin = options.margin ?? 8
  const viewport =
    options.viewport ??
    (typeof window === 'undefined'
      ? { width: 0, height: 0 }
      : { width: window.innerWidth, height: window.innerHeight })

  // Center on the visible horizontal slice of wide task bars so the popover
  // stays near the user's focus even when part of the bar is scrolled offscreen.
  const visibleLeft = Math.max(anchorRect.left, margin)
  const visibleRight = Math.min(anchorRect.right, viewport.width - margin)
  const anchorCenterX =
    visibleRight > visibleLeft
      ? (visibleLeft + visibleRight) / 2
      : anchorRect.left + anchorRect.width / 2

  const maxX = Math.max(margin, viewport.width - popoverSize.width - margin)
  const x = clamp(anchorCenterX - popoverSize.width / 2, margin, maxX)

  const spaceBelow = viewport.height - anchorRect.bottom - offset - margin
  const spaceAbove = anchorRect.top - offset - margin

  let placement: GanttPopoverPlacement = 'bottom'
  let rawY = anchorRect.bottom + offset

  if (
    popoverSize.height > spaceBelow &&
    (popoverSize.height <= spaceAbove || spaceAbove > spaceBelow)
  ) {
    placement = 'top'
    rawY = anchorRect.top - offset - popoverSize.height
  }

  const maxY = Math.max(margin, viewport.height - popoverSize.height - margin)
  const y = clamp(rawY, margin, maxY)

  return { x: Math.round(x), y: Math.round(y), placement }
}

export interface UseGanttPopoverOptions {
  rows: ComputedRef<GanttRow[]>
  rowByKey?: ComputedRef<Map<string, GanttRow>>
}

export function useGanttPopover(options: UseGanttPopoverOptions) {
  const popoverRef = ref<HTMLElement>()
  const state = shallowRef<GanttPopoverState | null>(null)

  const activeRow = computed<GanttRow | null>(() => {
    const current = state.value
    if (!current) return null
    if (options.rowByKey) {
      return options.rowByKey.value.get(current.rowKey) ?? null
    }
    return options.rows.value.find((row) => row.key === current.rowKey) ?? null
  })

  function reposition() {
    const current = state.value
    const popover = popoverRef.value
    if (!current || !popover) return

    const anchorRect = current.anchor.getBoundingClientRect()
    const popoverRect = popover.getBoundingClientRect()
    const next = computePopoverPosition(anchorRect, {
      width: popoverRect.width,
      height: popoverRect.height,
    })

    if (next.x !== current.x || next.y !== current.y || next.placement !== current.placement) {
      state.value = {
        ...current,
        x: next.x,
        y: next.y,
        placement: next.placement,
      }
    }
  }

  const dismiss = useDismissable({
    ignore: () =>
      [popoverRef.value, state.value?.anchor].filter((el): el is HTMLElement => Boolean(el)),
    resize: true,
    scroll: true,
    onDismiss: (reason) => close(reason === 'escape'),
  })

  function open(row: GanttRow, anchor: HTMLElement) {
    const anchorRect = anchor.getBoundingClientRect()
    const initial = computePopoverPosition(anchorRect, { width: 304, height: 220 })

    state.value = {
      rowKey: row.key,
      anchor,
      x: initial.x,
      y: initial.y,
      placement: initial.placement,
    }
    dismiss.start()

    nextTick(() => {
      reposition()
    })
  }

  function close(restoreFocus = false) {
    const anchor = state.value?.anchor
    if (!state.value) return
    state.value = null
    dismiss.stop()

    if (restoreFocus && anchor) {
      nextTick(() => anchor.focus({ preventScroll: true }))
    }
  }

  function toggle(row: GanttRow, anchor: HTMLElement) {
    if (state.value?.rowKey === row.key && state.value?.anchor === anchor) {
      close()
      return
    }
    open(row, anchor)
  }

  watch(activeRow, (row) => {
    if (state.value && !row) {
      close()
    }
  })

  onScopeDispose(() => {
    dismiss.stop()
  })

  return {
    popoverRef,
    state,
    activeRow,
    open,
    close,
    toggle,
    reposition,
  }
}
