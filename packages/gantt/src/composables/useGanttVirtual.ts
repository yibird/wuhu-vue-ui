import { useVirtualizer, type Rect, type Virtualizer } from '@tanstack/vue-virtual'
import { computed, watch, type ComputedRef, type Ref } from 'vue'
import { HEADER_HEIGHT, type HeaderSegment, type RowView } from '../utils/layout'

const ROW_OVERSCAN = 6
const COLUMN_OVERSCAN = 2
const FALLBACK_VIEWPORT_WIDTH = 1600
const FALLBACK_VIEWPORT_HEIGHT = 600

export interface UseGanttVirtualOptions {
  scrollRef: Ref<HTMLElement | undefined>
  rowViews: ComputedRef<RowView[]>
  days: ComputedRef<Date[]>
  dayWidth: ComputedRef<number>
  primarySegments: ComputedRef<HeaderSegment[]>
  secondarySegments: ComputedRef<HeaderSegment[]>
  rowHeight: () => number
  sidebarWidth: () => number
  height: () => string | number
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
    count: options.rowViews.value.length,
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

  const virtualRowViews = computed(() =>
    virtualRows.value.flatMap((item) => {
      const view = options.rowViews.value[item.index]
      return view ? [{ item, view }] : []
    }),
  )

  const visibleDayRange = computed(() => {
    const items = virtualColumns.value
    if (items.length === 0) return { start: 0, end: options.days.value.length - 1 }
    return {
      start: items[0]?.index ?? 0,
      end: items[items.length - 1]?.index ?? options.days.value.length - 1,
    }
  })

  const visibleDayCells = computed(() =>
    virtualColumns.value.flatMap((item) => {
      const day = options.days.value[item.index]
      return day ? [{ day, index: item.index }] : []
    }),
  )

  function windowSegments(segments: HeaderSegment[]): HeaderSegment[] {
    const { start, end } = visibleDayRange.value
    if (end < start) return []
    return segments.filter(
      (segment) => segment.startIndex <= end && segment.startIndex + segment.count > start,
    )
  }

  const visiblePrimarySegments = computed(() => windowSegments(options.primarySegments.value))
  const visibleSecondarySegments = computed(() => windowSegments(options.secondarySegments.value))

  watch(options.rowHeight, () => rowVirtualizer.value.measure())
  watch(options.dayWidth, () => columnVirtualizer.value.measure())

  return {
    rowVirtualizer,
    virtualRowViews,
    visibleDayCells,
    visiblePrimarySegments,
    visibleSecondarySegments,
  }
}
