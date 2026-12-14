import { computed, shallowRef, watch, type Ref } from 'vue'
import type { GanttRow, GanttTask } from '../types'
import { resolveTasks, type ResolvedTask } from '../utils/tasks'

export interface UseGanttRowsOptions {
  tasks: () => GanttTask[]
  today: Ref<Date>
  defaultExpandAll: () => boolean
  onExpand: (task: GanttTask, expanded: boolean) => void
}

export function useGanttRows(options: UseGanttRowsOptions) {
  const collapsedKeys = shallowRef(new Set<string>())
  const initializedGroups = new Set<string>()
  const lastExplicitCollapsed = new Map<string, boolean | undefined>()

  const resolution = computed(() => resolveTasks(options.tasks(), options.today.value))
  const byKey = computed(() => resolution.value.byKey)

  function syncCollapsedState() {
    const next = new Set(collapsedKeys.value)
    let changed = false
    const validGroups = new Set<string>()
    const all = resolution.value.all

    for (let index = 0; index < all.length; index += 1) {
      const resolved = all[index]!
      if (!resolved.hasChildren) continue
      validGroups.add(resolved.key)

      const explicit =
        typeof resolved.task.collapsed === 'boolean' ? resolved.task.collapsed : undefined

      if (!initializedGroups.has(resolved.key)) {
        initializedGroups.add(resolved.key)
        lastExplicitCollapsed.set(resolved.key, explicit)
        if (explicit === true || (explicit === undefined && !options.defaultExpandAll())) {
          next.add(resolved.key)
          changed = true
        }
        continue
      }

      const previousExplicit = lastExplicitCollapsed.get(resolved.key)
      if (explicit !== previousExplicit && explicit !== undefined) {
        if (explicit) {
          if (!next.has(resolved.key)) {
            next.add(resolved.key)
            changed = true
          }
        } else if (next.has(resolved.key)) {
          next.delete(resolved.key)
          changed = true
        }
      }
      lastExplicitCollapsed.set(resolved.key, explicit)
    }

    for (const key of next) {
      if (!validGroups.has(key)) {
        next.delete(key)
        changed = true
      }
    }

    for (const key of initializedGroups) {
      if (!validGroups.has(key)) {
        initializedGroups.delete(key)
        lastExplicitCollapsed.delete(key)
      }
    }

    if (changed) collapsedKeys.value = next
  }

  // Only group identity and explicit `collapsed` flags affect collapsed state.
  const collapsedSignature = computed(() => {
    const all = resolution.value.all
    let signature = ''
    for (let index = 0; index < all.length; index += 1) {
      const resolved = all[index]!
      if (!resolved.hasChildren) continue
      const flag =
        typeof resolved.task.collapsed === 'boolean' ? (resolved.task.collapsed ? '1' : '0') : 'n'
      signature += `${resolved.key}:${flag}|`
    }
    return signature
  })

  watch(collapsedSignature, syncCollapsedState, { immediate: true })

  watch(options.defaultExpandAll, (expandAll) => {
    const next = new Set(collapsedKeys.value)
    const all = resolution.value.all
    for (let index = 0; index < all.length; index += 1) {
      const resolved = all[index]!
      if (!resolved.hasChildren) continue
      const explicit =
        typeof resolved.task.collapsed === 'boolean' ? resolved.task.collapsed : undefined
      if (explicit === true) {
        next.add(resolved.key)
      } else if (explicit === false) {
        next.delete(resolved.key)
      } else if (expandAll) {
        next.delete(resolved.key)
      } else {
        next.add(resolved.key)
      }
    }
    collapsedKeys.value = next
  })

  const rowsState = computed(() => {
    const result: GanttRow[] = []
    const rowByKey = new Map<string, GanttRow>()
    const collapsed = collapsedKeys.value

    function walk(nodes: ResolvedTask[], depth: number) {
      for (let index = 0; index < nodes.length; index += 1) {
        const node = nodes[index]!
        const expanded = !collapsed.has(node.key)
        const row: GanttRow = {
          task: node.task,
          key: node.key,
          depth,
          index: result.length,
          start: node.start,
          end: node.end,
          progress: node.progress,
          color: node.color,
          hasChildren: node.hasChildren,
          expanded,
          parentKey: node.parentKey,
        }
        result.push(row)
        rowByKey.set(node.key, row)

        if (expanded && node.children.length > 0) walk(node.children, depth + 1)
      }
    }

    walk(resolution.value.roots, 0)
    return { rows: result, rowByKey }
  })

  const rows = computed<GanttRow[]>(() => rowsState.value.rows)
  const rowByKey = computed<Map<string, GanttRow>>(() => rowsState.value.rowByKey)

  function toggleTask(row: GanttRow) {
    if (!row.hasChildren) return

    const next = new Set(collapsedKeys.value)
    const expanded = next.has(row.key)
    if (expanded) next.delete(row.key)
    else next.add(row.key)

    collapsedKeys.value = next
    options.onExpand(row.task, expanded)
  }

  function expandAncestors(key: string): boolean {
    const resolved = byKey.value.get(key)
    if (!resolved) return false

    const next = new Set(collapsedKeys.value)
    let parentKey = resolved.parentKey
    let expanded = false

    while (parentKey) {
      if (next.delete(parentKey)) expanded = true
      parentKey = byKey.value.get(parentKey)?.parentKey ?? null
    }

    if (expanded) collapsedKeys.value = next
    return expanded
  }

  return {
    resolution,
    byKey,
    rows,
    rowByKey,
    toggleTask,
    expandAncestors,
  }
}
