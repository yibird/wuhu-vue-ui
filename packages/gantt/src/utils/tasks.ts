import type { GanttTask, GanttTaskId } from '../types'
import { daySerial, parseDate, startOfDay } from './date'

export const DEFAULT_TASK_COLOR = '#5a54f9'
export const DEFAULT_GROUP_COLOR = '#8b86fb'

export interface ResolvedTask {
  task: GanttTask
  key: string
  start: Date
  end: Date
  progress: number
  color: string
  children: ResolvedTask[]
  hasChildren: boolean
  dependencies: GanttTaskId[]
  parentKey: string | null
}

export interface TaskResolution {
  roots: ResolvedTask[]
  all: ResolvedTask[]
  byKey: Map<string, ResolvedTask>
}

export function taskKey(id: GanttTaskId): string {
  return `${typeof id}:${String(id)}`
}

function normalizeProgress(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.min(100, Math.max(0, value))
}

function rangeProgress(children: ResolvedTask[]): number {
  if (children.length === 0) return 0

  let totalWeight = 0
  let weighted = 0
  for (let index = 0; index < children.length; index += 1) {
    const child = children[index]!
    const weight = Math.max(1, daySerial(child.end) - daySerial(child.start) + 1)
    totalWeight += weight
    weighted += child.progress * weight
  }

  return totalWeight > 0 ? Math.round(weighted / totalWeight) : 0
}

export function resolveTasks(tasks: GanttTask[], today = startOfDay(new Date())): TaskResolution {
  const normalizedToday = startOfDay(today)
  const all: ResolvedTask[] = []
  const byKey = new Map<string, ResolvedTask>()

  function resolve(
    task: GanttTask,
    parentKey: string | null,
    inheritedColor: string | undefined,
  ): ResolvedTask {
    const key = taskKey(task.id)
    if (byKey.has(key)) {
      throw new Error(`[Gantt] Duplicate task id: ${String(task.id)}`)
    }
    // Reserve key before recursing to catch cyclic / duplicate descendant IDs.
    byKey.set(key, undefined as unknown as ResolvedTask)

    const rawChildren = task.children
    const children: ResolvedTask[] = []
    let minChildStart: Date | null = null
    let minChildStartSerial = Infinity
    let maxChildEnd: Date | null = null
    let maxChildEndSerial = -Infinity

    if (rawChildren && rawChildren.length > 0) {
      const childColor = task.color ?? inheritedColor
      for (let index = 0; index < rawChildren.length; index += 1) {
        const child = resolve(rawChildren[index]!, key, childColor)
        children.push(child)
        const sSerial = daySerial(child.start)
        if (sSerial < minChildStartSerial) {
          minChildStartSerial = sSerial
          minChildStart = child.start
        }
        const eSerial = daySerial(child.end)
        if (eSerial > maxChildEndSerial) {
          maxChildEndSerial = eSerial
          maxChildEnd = child.end
        }
      }
    }

    const hasChildren = children.length > 0
    const explicitStart = parseDate(task.start)
    const explicitEnd = parseDate(task.end)

    let start: Date
    let end: Date

    if (hasChildren) {
      if (explicitStart && minChildStart) {
        start = daySerial(explicitStart) <= minChildStartSerial ? explicitStart : minChildStart
      } else {
        start = explicitStart ?? minChildStart ?? normalizedToday
      }

      if (explicitEnd && maxChildEnd) {
        end = daySerial(explicitEnd) >= maxChildEndSerial ? explicitEnd : maxChildEnd
      } else {
        end = explicitEnd ?? maxChildEnd ?? start
      }
    } else {
      start = explicitStart ?? explicitEnd ?? normalizedToday
      end = explicitEnd ?? start
    }

    if (task.milestone && !hasChildren) {
      end = start
    } else if (daySerial(end) < daySerial(start)) {
      end = start
    }

    const color = hasChildren
      ? (task.color ?? DEFAULT_GROUP_COLOR)
      : (task.color ?? inheritedColor ?? DEFAULT_TASK_COLOR)

    const explicitProgress = normalizeProgress(task.progress)
    const progress = explicitProgress ?? (hasChildren ? rangeProgress(children) : 0)

    const resolved: ResolvedTask = {
      task,
      key,
      start,
      end,
      progress,
      color,
      children,
      hasChildren,
      dependencies: Array.isArray(task.dependencies) ? task.dependencies : [],
      parentKey,
    }

    all.push(resolved)
    byKey.set(key, resolved)
    return resolved
  }

  const roots: ResolvedTask[] = []
  for (let index = 0; index < tasks.length; index += 1) {
    roots.push(resolve(tasks[index]!, null, undefined))
  }

  return { roots, all, byKey }
}
