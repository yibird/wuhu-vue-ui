import type { CSSProperties } from 'vue'
import type { GanttDragMode, GanttHeaderSegment, GanttRow, GanttView } from '../types'
import { pickContrastText } from './color'
import { addDays, dayDiff } from './date'
import { taskKey } from './tasks'

export const HEADER_HEIGHT = 60
export const DEPENDENCY_CORNER_RADIUS = 8

export const DEFAULT_DAY_WIDTH: Record<GanttView, number> = {
  day: 52,
  week: 20,
  month: 7,
}

export type HeaderSegment = GanttHeaderSegment

export interface BarLayout {
  left: number
  top: number
  width: number
  height: number
  isMilestone: boolean
  isGroup: boolean
}

export interface RowView {
  row: GanttRow
  layout: BarLayout
  style: CSSProperties
}

export interface DependencyLine {
  key: string
  path: string
}

export function computeBarLayout(
  row: GanttRow,
  start: Date,
  end: Date,
  rangeStart: Date,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
): BarLayout {
  const startX = dayDiff(start, rangeStart) * dayWidth
  const milestone = Boolean(row.task.milestone) && !row.hasChildren

  if (milestone) {
    const size = taskHeight
    return {
      left: startX + dayWidth / 2 - size / 2,
      top: (rowHeight - size) / 2,
      width: size,
      height: size,
      isMilestone: true,
      isGroup: false,
    }
  }

  const groupHeight = Math.min(10, Math.max(6, Math.round(taskHeight * 0.42)))
  const height = row.hasChildren ? groupHeight : taskHeight
  const endX = (dayDiff(end, rangeStart) + 1) * dayWidth
  const width = Math.max(4, endX - startX - 4)

  return {
    left: startX + 2,
    top: Math.round((rowHeight - height) / 2),
    width,
    height,
    isMilestone: false,
    isGroup: row.hasChildren,
  }
}

const colorStyleCache = new Map<string, CSSProperties>()

export interface TaskColorOverrides {
  textColor?: string
  progressColor?: string
}

export function taskColorStyle(color: string, overrides?: TaskColorOverrides): CSSProperties {
  const cacheKey = `${color}|${overrides?.textColor ?? ''}|${overrides?.progressColor ?? ''}`
  const cached = colorStyleCache.get(cacheKey)
  if (cached) return cached

  const textColor = overrides?.textColor ?? pickContrastText(color)
  const progressColor =
    overrides?.progressColor ??
    (textColor === '#ffffff' ? 'rgba(0, 0, 0, 0.18)' : 'rgba(0, 0, 0, 0.12)')

  const style = {
    '--w-gantt-task-color': color,
    '--w-gantt-task-text': textColor,
    '--w-gantt-task-progress': progressColor,
  } as CSSProperties

  if (colorStyleCache.size >= 256) colorStyleCache.clear()
  colorStyleCache.set(cacheKey, style)
  return style
}

export function buildBarStyle(
  layout: BarLayout,
  color: string,
  overrides?: TaskColorOverrides,
): CSSProperties {
  return {
    left: `${layout.left}px`,
    top: `${layout.top}px`,
    width: `${layout.width}px`,
    height: `${layout.height}px`,
    ...taskColorStyle(color, overrides),
  }
}

export function clampTaskDateDelta(
  mode: GanttDragMode,
  deltaDays: number,
  originStart: Date,
  originEnd: Date,
  rangeStart: Date,
  rangeEnd: Date,
): { start: Date; end: Date } {
  let nextStart = originStart
  let nextEnd = originEnd
  let delta = deltaDays

  if (mode === 'move') {
    const min = Math.min(0, dayDiff(rangeStart, originStart))
    const max = Math.max(0, dayDiff(rangeEnd, originEnd))
    delta = Math.min(max, Math.max(min, delta))
    nextStart = addDays(originStart, delta)
    nextEnd = addDays(originEnd, delta)
  } else if (mode === 'resize-start') {
    const min = Math.min(0, dayDiff(rangeStart, originStart))
    const max = Math.max(0, dayDiff(originEnd, originStart))
    delta = Math.min(max, Math.max(min, delta))
    nextStart = addDays(originStart, delta)
  } else {
    const min = Math.min(0, dayDiff(originStart, originEnd))
    const max = Math.max(0, dayDiff(rangeEnd, originEnd))
    delta = Math.min(max, Math.max(min, delta))
    nextEnd = addDays(originEnd, delta)
  }

  return { start: nextStart, end: nextEnd }
}

export function buildDependencyLines(
  rows: GanttRow[],
  getEffectiveDates: (row: GanttRow) => { start: Date; end: Date },
  rangeStart: Date,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
): DependencyLine[] {
  const visible = new Map(rows.map((row) => [row.key, row]))
  const lines: DependencyLine[] = []

  for (const row of rows) {
    for (const dependencyId of new Set(row.task.dependencies ?? [])) {
      const predecessor = visible.get(taskKey(dependencyId))
      if (!predecessor || predecessor.key === row.key) continue

      const predDates = getEffectiveDates(predecessor)
      const dates = getEffectiveDates(row)
      const predMilestone = Boolean(predecessor.task.milestone) && !predecessor.hasChildren
      const milestone = Boolean(row.task.milestone) && !row.hasChildren

      const predStartX = dayDiff(predDates.start, rangeStart) * dayWidth
      const predEndX = (dayDiff(predDates.end, rangeStart) + 1) * dayWidth
      const targetStartX = dayDiff(dates.start, rangeStart) * dayWidth

      const fromX = predMilestone ? predStartX + dayWidth / 2 + taskHeight / 2 : predEndX + 2
      const toX = milestone ? targetStartX + dayWidth / 2 - taskHeight / 2 - 2 : targetStartX - 2
      const fromY = predecessor.index * rowHeight + rowHeight / 2
      const toY = row.index * rowHeight + rowHeight / 2

      let path: string
      if (toX >= fromX + 20) {
        const midX = (fromX + toX) / 2
        path = `M ${fromX} ${fromY} C ${midX} ${fromY}, ${midX} ${toY}, ${toX} ${toY}`
      } else {
        const detourX = Math.max(fromX, toX) + 22
        const verticalSpan = Math.abs(toY - fromY)
        const radius = Math.min(
          DEPENDENCY_CORNER_RADIUS,
          verticalSpan / 2,
          (detourX - Math.max(fromX, toX)) / 2,
          (detourX - toX) / 2,
        )
        const direction = toY >= fromY ? 1 : -1

        path =
          radius >= 1
            ? [
                `M ${fromX} ${fromY}`,
                `H ${detourX - radius}`,
                `Q ${detourX} ${fromY} ${detourX} ${fromY + direction * radius}`,
                `V ${toY - direction * radius}`,
                `Q ${detourX} ${toY} ${detourX - radius} ${toY}`,
                `H ${toX}`,
              ].join(' ')
            : `M ${fromX} ${fromY} H ${detourX} V ${toY} H ${toX}`
      }

      lines.push({
        key: `${predecessor.key}->${row.key}`,
        path,
      })
    }
  }

  return lines
}
