import type { CSSProperties } from 'vue'
import type { GanttDragMode, GanttHeaderSegment, GanttRow, GanttView } from '../types'
import { pickContrastText } from './color'
import { addDays, dayDiff, daySerial } from './date'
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

export interface DependencyGraph {
  lines: DependencyLine[]
  byKey: Map<string, number>
  incident: Map<string, { predecessor: GanttRow; target: GanttRow; lineIndex: number }[]>
}

export function computeBarLayout(
  row: GanttRow,
  start: Date,
  end: Date,
  rangeStart: Date,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
  rangeStartSerial = daySerial(rangeStart),
): BarLayout {
  const startX = (daySerial(start) - rangeStartSerial) * dayWidth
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
  const endX = (daySerial(end) - rangeStartSerial + 1) * dayWidth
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

export function buildDependencyPath(
  predecessor: GanttRow,
  target: GanttRow,
  predStart: Date,
  predEnd: Date,
  targetStart: Date,
  rangeStartSerial: number,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
): string {
  const predMilestone = Boolean(predecessor.task.milestone) && !predecessor.hasChildren
  const milestone = Boolean(target.task.milestone) && !target.hasChildren

  const predStartX = (daySerial(predStart) - rangeStartSerial) * dayWidth
  const predEndX = (daySerial(predEnd) - rangeStartSerial + 1) * dayWidth
  const targetStartX = (daySerial(targetStart) - rangeStartSerial) * dayWidth

  const fromX = predMilestone ? predStartX + dayWidth / 2 + taskHeight / 2 : predEndX + 2
  const toX = milestone ? targetStartX + dayWidth / 2 - taskHeight / 2 - 2 : targetStartX - 2
  const fromY = predecessor.index * rowHeight + rowHeight / 2
  const toY = target.index * rowHeight + rowHeight / 2

  if (toX >= fromX + 20) {
    const midX = (fromX + toX) / 2
    return `M ${fromX} ${fromY} C ${midX} ${fromY}, ${midX} ${toY}, ${toX} ${toY}`
  }

  const detourX = Math.max(fromX, toX) + 22
  const verticalSpan = Math.abs(toY - fromY)
  const radius = Math.min(
    DEPENDENCY_CORNER_RADIUS,
    verticalSpan / 2,
    (detourX - Math.max(fromX, toX)) / 2,
    (detourX - toX) / 2,
  )
  const direction = toY >= fromY ? 1 : -1

  return radius >= 1
    ? `M ${fromX} ${fromY} H ${detourX - radius} Q ${detourX} ${fromY} ${detourX} ${fromY + direction * radius} V ${toY - direction * radius} Q ${detourX} ${toY} ${detourX - radius} ${toY} H ${toX}`
    : `M ${fromX} ${fromY} H ${detourX} V ${toY} H ${toX}`
}

export function buildDependencyGraph(
  rows: GanttRow[],
  rangeStart: Date,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
): DependencyGraph {
  const rangeStartSerial = daySerial(rangeStart)
  const visible = new Map<string, GanttRow>()
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!
    visible.set(row.key, row)
  }

  const lines: DependencyLine[] = []
  const byKey = new Map<string, number>()
  const incident = new Map<
    string,
    { predecessor: GanttRow; target: GanttRow; lineIndex: number }[]
  >()

  const pushIncident = (
    rowKey: string,
    edge: { predecessor: GanttRow; target: GanttRow; lineIndex: number },
  ) => {
    let list = incident.get(rowKey)
    if (!list) {
      list = []
      incident.set(rowKey, list)
    }
    list.push(edge)
  }

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!
    const deps = row.task.dependencies
    if (!deps || deps.length === 0) continue

    const seen = deps.length > 1 ? new Set<string>() : null
    for (let depIndex = 0; depIndex < deps.length; depIndex += 1) {
      const depKey = taskKey(deps[depIndex]!)
      if (seen) {
        if (seen.has(depKey)) continue
        seen.add(depKey)
      }
      const predecessor = visible.get(depKey)
      if (!predecessor || predecessor.key === row.key) continue

      const key = `${predecessor.key}->${row.key}`
      const lineIndex = lines.length
      lines.push({
        key,
        path: buildDependencyPath(
          predecessor,
          row,
          predecessor.start,
          predecessor.end,
          row.start,
          rangeStartSerial,
          dayWidth,
          rowHeight,
          taskHeight,
        ),
      })
      byKey.set(key, lineIndex)
      const edge = { predecessor, target: row, lineIndex }
      pushIncident(predecessor.key, edge)
      pushIncident(row.key, edge)
    }
  }

  return { lines, byKey, incident }
}

/**
 * Updates only dependency paths incident to the currently dragged task in
 * O(deg(task)) time instead of rebuilding all dependency edges across the chart.
 */
export function patchDependencyGraphForDrag(
  graph: DependencyGraph,
  draggedKey: string,
  previewStart: Date,
  previewEnd: Date,
  rangeStartSerial: number,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
): DependencyLine[] {
  const edges = graph.incident.get(draggedKey)
  if (!edges || edges.length === 0) return graph.lines

  const next = graph.lines.slice()
  for (let index = 0; index < edges.length; index += 1) {
    const { predecessor, target, lineIndex } = edges[index]!
    const predStart = predecessor.key === draggedKey ? previewStart : predecessor.start
    const predEnd = predecessor.key === draggedKey ? previewEnd : predecessor.end
    const targetStart = target.key === draggedKey ? previewStart : target.start

    next[lineIndex] = {
      key: graph.lines[lineIndex]!.key,
      path: buildDependencyPath(
        predecessor,
        target,
        predStart,
        predEnd,
        targetStart,
        rangeStartSerial,
        dayWidth,
        rowHeight,
        taskHeight,
      ),
    }
  }
  return next
}

export function buildDependencyLines(
  rows: GanttRow[],
  getEffectiveDates: (row: GanttRow) => { start: Date; end: Date },
  rangeStart: Date,
  dayWidth: number,
  rowHeight: number,
  taskHeight: number,
): DependencyLine[] {
  const rangeStartSerial = daySerial(rangeStart)
  const visible = new Map<string, GanttRow>()
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!
    visible.set(row.key, row)
  }

  const lines: DependencyLine[] = []
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index]!
    const deps = row.task.dependencies
    if (!deps || deps.length === 0) continue

    const seen = deps.length > 1 ? new Set<string>() : null
    for (let depIndex = 0; depIndex < deps.length; depIndex += 1) {
      const depKey = taskKey(deps[depIndex]!)
      if (seen) {
        if (seen.has(depKey)) continue
        seen.add(depKey)
      }
      const predecessor = visible.get(depKey)
      if (!predecessor || predecessor.key === row.key) continue

      const predDates = getEffectiveDates(predecessor)
      const dates = getEffectiveDates(row)
      lines.push({
        key: `${predecessor.key}->${row.key}`,
        path: buildDependencyPath(
          predecessor,
          row,
          predDates.start,
          predDates.end,
          dates.start,
          rangeStartSerial,
          dayWidth,
          rowHeight,
          taskHeight,
        ),
      })
    }
  }

  return lines
}
