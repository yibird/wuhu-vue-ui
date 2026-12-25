import { usePointerDrag, useRaf } from '@wuhu-vue-ui/core'
import { onScopeDispose, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import type {
  GanttDragEndEvent,
  GanttDragMode,
  GanttRow,
  GanttTask,
  GanttTaskDragEvent,
  GanttTaskUpdateEvent,
} from '../types'
import { isSameDay } from '../utils/date'
import { clampTaskDateDelta } from '../utils/layout'

const DRAG_THRESHOLD = 4

export interface GanttDragState {
  row: GanttRow
  mode: GanttDragMode
  pointerId: number
  pointerX: number
  startClientX: number
  startScrollLeft: number
  originStart: Date
  originEnd: Date
  previewStart: Date
  previewEnd: Date
  /** Becomes true once the pointer moves past DRAG_THRESHOLD. */
  active: boolean
}

export interface UseGanttDragOptions {
  scrollRef: Ref<HTMLElement | undefined>
  range: ComputedRef<{ start: Date; end: Date }>
  dayWidth: ComputedRef<number>
  sidebarWidth: () => number
  readonly: () => boolean
  draggable: () => boolean
  resizable: () => boolean
  onSelectRow: (row: GanttRow) => void
  onHideTooltip: () => void
  onTaskDragStart: (task: GanttTask, mode: GanttDragMode) => void
  onTaskDrag: (event: GanttTaskDragEvent) => void
  onTaskDragEnd: (event: GanttDragEndEvent) => void
  onTaskUpdate: (event: GanttTaskUpdateEvent) => void
}

export function useGanttDrag(options: UseGanttDragOptions) {
  const dragState = shallowRef<GanttDragState | null>(null)

  let lastDragEndAt = 0
  let previousUserSelect = ''
  let dragCaptureTarget: HTMLElement | null = null
  let dragScrollRect: DOMRect | null = null

  function canMove(row: GanttRow): boolean {
    return !options.readonly() && options.draggable() && !row.hasChildren && !row.task.disabled
  }

  function canResize(row: GanttRow): boolean {
    return (
      !options.readonly() &&
      options.resizable() &&
      !row.hasChildren &&
      !row.task.milestone &&
      !row.task.disabled
    )
  }

  function effectiveDates(row: GanttRow): { start: Date; end: Date } {
    const drag = dragState.value
    if (drag && drag.row.key === row.key) {
      return { start: drag.previewStart, end: drag.previewEnd }
    }
    return { start: row.start, end: row.end }
  }

  function isRecentDragEnd(): boolean {
    return Date.now() - lastDragEndAt < 150
  }

  function tickAutoScroll() {
    const state = dragState.value
    const scroll = options.scrollRef.value
    if (!state || !scroll) return

    const rect = dragScrollRect ?? (dragScrollRect = scroll.getBoundingClientRect())
    const leftEdge = rect.left + options.sidebarWidth() + 36
    const rightEdge = rect.right - 36
    let delta = 0

    if (state.pointerX > rightEdge) {
      delta = Math.min(20, 6 + (state.pointerX - rightEdge) / 2)
    } else if (state.pointerX < leftEdge) {
      delta = -Math.min(20, 6 + (leftEdge - state.pointerX) / 2)
    }

    if (delta !== 0) {
      const before = scroll.scrollLeft
      scroll.scrollLeft += delta
      if (scroll.scrollLeft === before) return
      updatePreviewAt(state.pointerX)
      autoScrollRaf.schedule()
    }
  }

  const autoScrollRaf = useRaf(tickAutoScroll)

  function maybeScheduleAutoScroll(pointerX: number) {
    if (typeof requestAnimationFrame === 'undefined' || autoScrollRaf.isPending()) return
    const scroll = options.scrollRef.value
    if (!scroll) return
    const rect = dragScrollRect ?? (dragScrollRect = scroll.getBoundingClientRect())
    const leftEdge = rect.left + options.sidebarWidth() + 36
    const rightEdge = rect.right - 36
    if (pointerX > rightEdge || pointerX < leftEdge) {
      autoScrollRaf.schedule()
    }
  }

  function updatePreviewAt(clientX: number) {
    const state = dragState.value
    if (!state) return

    const scrollLeft = options.scrollRef.value?.scrollLeft ?? 0
    const scrollDelta = scrollLeft - state.startScrollLeft
    const rawDelta = Math.round(
      (clientX - state.startClientX + scrollDelta) / options.dayWidth.value,
    )

    const { start: nextStart, end: nextEnd } = clampTaskDateDelta(
      state.mode,
      rawDelta,
      state.originStart,
      state.originEnd,
      options.range.value.start,
      options.range.value.end,
    )

    const datesChanged =
      !isSameDay(nextStart, state.previewStart) || !isSameDay(nextEnd, state.previewEnd)

    state.pointerX = clientX
    if (!datesChanged) return

    dragState.value = {
      ...state,
      previewStart: nextStart,
      previewEnd: nextEnd,
    }

    options.onTaskDrag({
      task: state.row.task,
      mode: state.mode,
      start: nextStart,
      end: nextEnd,
    })
  }

  function activateDrag(state: GanttDragState) {
    if (state.active) return

    dragScrollRect = options.scrollRef.value?.getBoundingClientRect() ?? null
    dragState.value = { ...state, active: true }

    if (typeof document !== 'undefined') {
      previousUserSelect = document.body.style.userSelect
      document.body.style.userSelect = 'none'
    }

    options.onTaskDragStart(state.row.task, state.mode)
    maybeScheduleAutoScroll(state.pointerX)
  }

  function handleDragMove(event: PointerEvent) {
    const state = dragState.value
    if (!state || event.pointerId !== state.pointerId) return

    if (!state.active) {
      if (Math.abs(event.clientX - state.startClientX) < DRAG_THRESHOLD) return
      activateDrag(state)
    }

    updatePreviewAt(event.clientX)
    maybeScheduleAutoScroll(event.clientX)
  }

  function handleDragKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && dragState.value) {
      event.preventDefault()
      cancelDrag()
    }
  }

  function cleanupDragListeners(pointerId: number) {
    drag.stop()
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleDragKeydown)
      window.removeEventListener('blur', cancelDrag)
    }
    if (dragCaptureTarget) {
      try {
        dragCaptureTarget.releasePointerCapture(pointerId)
      } catch {
        // Pointer capture may already be released.
      }
      dragCaptureTarget = null
    }
    autoScrollRaf.cancel()
  }

  function finishDrag(canceled: boolean) {
    const state = dragState.value
    if (!state) return

    cleanupDragListeners(state.pointerId)

    if (state.active) {
      if (typeof document !== 'undefined') {
        document.body.style.userSelect = previousUserSelect
      }
      lastDragEndAt = Date.now()
    }

    const changed =
      !isSameDay(state.previewStart, state.originStart) ||
      !isSameDay(state.previewEnd, state.originEnd)
    const effectiveChanged = state.active && !canceled && changed

    const endEvent: GanttDragEndEvent = {
      task: state.row.task,
      mode: state.mode,
      start: state.previewStart,
      end: state.previewEnd,
      canceled,
      changed: effectiveChanged,
    }

    if (effectiveChanged) {
      options.onSelectRow(state.row)
      options.onTaskUpdate({
        task: state.row.task,
        mode: state.mode,
        start: state.previewStart,
        end: state.previewEnd,
        previousStart: state.originStart,
        previousEnd: state.originEnd,
      })
    }

    dragState.value = null
    dragScrollRect = null
    options.onTaskDragEnd(endEvent)
  }

  function handleDragEnd(event: PointerEvent) {
    const state = dragState.value
    if (!state || event.pointerId !== state.pointerId) return
    if (state.active) updatePreviewAt(event.clientX)
    finishDrag(false)
  }

  function handleDragCancel(event: PointerEvent) {
    const state = dragState.value
    if (!state || event.pointerId !== state.pointerId) return
    finishDrag(true)
  }

  function cancelDrag() {
    if (dragState.value) finishDrag(true)
  }

  const drag = usePointerDrag({
    onMove: handleDragMove,
    onEnd: handleDragEnd,
    onCancel: handleDragCancel,
  })

  function beginTaskDrag(event: PointerEvent, row: GanttRow) {
    if (dragState.value || event.button !== 0) return

    const target = event.target as HTMLElement | null
    const handle = target?.closest<HTMLElement>('[data-w-gantt-handle]')
    const handleEdge = handle?.dataset.wGanttHandle
    const mode: GanttDragMode =
      handleEdge === 'start' ? 'resize-start' : handleEdge === 'end' ? 'resize-end' : 'move'

    if (mode === 'move' && !canMove(row)) return
    if (mode !== 'move' && !canResize(row)) return
    if (event.pointerId === undefined) return

    event.preventDefault()
    event.stopPropagation()
    options.onHideTooltip()

    // `preventDefault` suppresses browser focus-on-mousedown; restore focus explicitly.
    const bar = event.currentTarget
    if (bar instanceof HTMLElement) bar.focus({ preventScroll: true })

    dragState.value = {
      row,
      mode,
      pointerId: event.pointerId,
      pointerX: event.clientX,
      startClientX: event.clientX,
      startScrollLeft: options.scrollRef.value?.scrollLeft ?? 0,
      originStart: row.start,
      originEnd: row.end,
      previewStart: row.start,
      previewEnd: row.end,
      active: false,
    }

    dragCaptureTarget = event.currentTarget as HTMLElement | null
    try {
      dragCaptureTarget?.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is best-effort.
    }

    drag.start(event)
    window.addEventListener('keydown', handleDragKeydown)
    window.addEventListener('blur', cancelDrag)
  }

  function keyboardNudge(row: GanttRow, mode: GanttDragMode, deltaDays: number) {
    if (deltaDays === 0) return

    const { start: nextStart, end: nextEnd } = clampTaskDateDelta(
      mode,
      deltaDays,
      row.start,
      row.end,
      options.range.value.start,
      options.range.value.end,
    )

    if (isSameDay(nextStart, row.start) && isSameDay(nextEnd, row.end)) return

    options.onTaskUpdate({
      task: row.task,
      mode,
      start: nextStart,
      end: nextEnd,
      previousStart: row.start,
      previousEnd: row.end,
    })
  }

  watch([options.readonly, options.draggable, options.resizable], ([ro, dr, rs]) => {
    const state = dragState.value
    if (!state) return
    if (ro || (state.mode === 'move' ? !dr : !rs)) {
      cancelDrag()
    }
  })

  onScopeDispose(() => {
    cleanupDragListeners(dragState.value?.pointerId ?? 0)
    if (dragState.value?.active && typeof document !== 'undefined') {
      document.body.style.userSelect = previousUserSelect
    }
    dragState.value = null
  })

  return {
    dragState,
    canMove,
    canResize,
    effectiveDates,
    isRecentDragEnd,
    beginTaskDrag,
    keyboardNudge,
  }
}
