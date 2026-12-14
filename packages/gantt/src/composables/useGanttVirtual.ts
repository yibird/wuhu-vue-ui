import { useVirtualizer, type Rect, type Virtualizer } from '@tanstack/vue-virtual'
import { computed, watch, type ComputedRef, type Ref } from 'vue'
import type { GanttRow } from '../types'
import {
  buildBarStyle,
  computeBarLayout,
  HEADER_HEIGHT,
  type HeaderSegment,
  type RowView,
} from '../utils/layout'

const ROW_OVERSCAN = 6
const COLUMN_OVERSCAN = 2
const FALLBACK_VIEWPORT_WIDTH = 1600
const FALLBACK_VIEWPORT_HEIGHT = 600

export interface UseGanttVirtualOptions {
  scrollRef: Ref<HTMLElement | undefined>
  rows: ComputedRef<GanttRow[]>
  range: ComputedRef<{ start: Date; end: Date }>
  rangeStartSerial: ComputedRef<number>
  days: ComputedRef<Date[]>
  dayWidth: ComputedRef<number>
  primarySegments: ComputedRef<HeaderSegment[]>
  secondarySegments: ComputedRef<HeaderSegment[]>
  rowHeight: () => number
  taskHeight: () => number
  sidebarWidth: () => number
  height: () => string | number
}

/** Binary-searches sorted non-overlapping header segments for `[start, end]`. */
function sliceVisibleSegments(
  segments: HeaderSegment[],
  start: number,
  end: number,
): HeaderSegment[] {
  const length = segments.length
  if (length === 0 || end < start) return []

  let lo = 0
  let hi = length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    const seg = segments[mid]!
    if (seg.startIndex + seg.count <= start) lo = mid + 1
    else hi = mid
  }

  const result: HeaderSegment[] = []
  for (let index = lo; index < length; index += 1) {
    const seg = segments[index]!
    if (seg.startIndex > end) break
    result.push(seg)
  }
  return result
}

export function useGanttVirtual(options: UseGanttVirtualOptions) {
  const fallbackViewportHeight = computed(() => {
    const h = options.height()
    if (typeof h === 'number') return Math.max(1, h)
    const px = /^(\d+(?:\.\d+)?)px$/.exec(h)
    return px ? Number(px[1]) : FALLBACK_VIEWPORT_HEIGHT
  })

  function observeElementRect(
    instance: Virtualizer<HTMLElement, Element>,
    callback: (rect: Rect) => void,
  ): (() => void) | undefined {
    const element = instance.scrollElement
    if (!element) return

    const measure = () => {
      const rect = element.getBoundingClientRect()
      callback({
        width: rect.width || element.clientWidth || FALLBACK_VIEWPORT_WIDTH,
        height: rect.height || element.clientHeight || fallbackViewportHeight.value,
      })
    }

    measure()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure)
      observer.observe(element)
      return () => observer.disconnect()
    }
  }

  const rowVirtualizerOptions = computed(() => ({
    count: options.rows.value.length,
    getScrollElement: () => options.scrollRef.value ?? null,
    estimateSize: () => options.rowHeight(),
    overscan: ROW_OVERSCAN,
    paddingStart: HEADER_HEIGHT,
    observeElementRect,
    initialRect: { width: FALLBACK_VIEWPORT_WIDTH, height: fallbackViewportHeight.value },
  }))

  const rowVirtualizer = useVirtualizer(rowVirtualizerOptions)
  const virtualRows = computed(() => rowVirtualizer.value.getVirtualItems())

  const columnVirtualizerOptions = computed(() => ({
    count: options.days.value.length,
    getScrollElement: () => options.scrollRef.value ?? null,
    estimateSize: () => options.dayWidth.value,
    overscan: COLUMN_OVERSCAN,
    horizontal: true,
    paddingStart: options.sidebarWidth(),
    observeElementRect,
    initialRect: { width: FALLBACK_VIEWPORT_WIDTH, height: fallbackViewportHeight.value },
  }))

  const columnVirtualizer = useVirtualizer(columnVirtualizerOptions)
  const virtualColumns = computed(() => columnVirtualizer.value.getVirtualItems())

  const rowViewCache = computed(() => {
    const rangeStart = options.range.value.start
    const rangeStartSerial = options.rangeStartSerial.value
    const width = options.dayWidth.value
    const rowHeight = options.rowHeight()
    const taskHeight = options.taskHeight()
    const cache = new WeakMap<GanttRow, RowView>()

    return (row: GanttRow): RowView => {
      let view = cache.get(row)
      if (!view) {
        const layout = computeBarLayout(
          row,
          row.start,
          row.end,
          rangeStart,
          width,
          rowHeight,
          taskHeight,
          rangeStartSerial,
        )
        view = {
          row,
          layout,
          style: buildBarStyle(layout, row.color, {
            textColor: row.task.textColor,
            progressColor: row.task.progressColor,
          }),
        }
        cache.set(row, view)
      }
      return view
    }
  })

  // Lazily compute & memoize BarLayout + style ONLY for the currently visible virtual rows.
  const virtualRowViews = computed(() => {
    const allRows = options.rows.value
    const getView = rowViewCache.value
    const items = virtualRows.value
    const result: { item: (typeof items)[number]; view: RowView }[] = []

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]!
      const row = allRows[item.index]
      if (!row) continue
      result.push({
        item,
        view: getView(row),
      })
    }

    return result
  })

  const visibleDayRange = computed(() => {
    const items = virtualColumns.value
    if (items.length === 0) return { start: 0, end: options.days.value.length - 1 }
    return {
      start: items[0]?.index ?? 0,
      end: items[items.length - 1]?.index ?? options.days.value.length - 1,
    }
  })

  const visibleDayCells = computed(() => {
    const allDays = options.days.value
    const items = virtualColumns.value
    const result: { day: Date; index: number }[] = []
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]!
      const day = allDays[item.index]
      if (day) result.push({ day, index: item.index })
    }
    return result
  })

  const visiblePrimarySegments = computed(() =>
    sliceVisibleSegments(
      options.primarySegments.value,
      visibleDayRange.value.start,
      visibleDayRange.value.end,
    ),
  )

  const visibleSecondarySegments = computed(() =>
    sliceVisibleSegments(
      options.secondarySegments.value,
      visibleDayRange.value.start,
      visibleDayRange.value.end,
    ),
  )

  watch(options.rowHeight, () => rowVirtualizer.value.measure())
  watch(options.dayWidth, () => columnVirtualizer.value.measure())
  watch(options.sidebarWidth, () => columnVirtualizer.value.measure())

  return {
    rowVirtualizer,
    virtualRowViews,
    visibleDayCells,
    visiblePrimarySegments,
    visibleSecondarySegments,
  }
}
