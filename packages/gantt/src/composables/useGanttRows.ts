import { computed, ref, watch, type Ref } from 'vue'
import type { GanttRow, GanttTask } from '../types'
import { resolveTasks, type ResolvedTask } from '../utils/tasks'

export interface UseGanttRowsOptions {
  tasks: () => GanttTask[]
  today: Ref<Date>
  defaultExpandAll: () => boolean
  onExpand: (task: GanttTask, expanded: boolean) => void
}

export function useGanttRows(options: UseGanttRowsOptions) {
  const collapsedKeys = ref(new Set<string>())
  const initializedGroups = new Set<string>()
  const lastExplicitCollapsed = new Map<string, boolean | undefined>()

  const resolution = computed(() => resolveTasks(options.tasks(), options.today.value))
  const byKey = computed(() => resolution.value.byKey)

  function syncCollapsedState() {
    const next = new Set(collapsedKeys.value)
    let changed = false
    const validGroups = new Set<string>()

    for (const resolved of resolution.value.all) {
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
  const collapsedSignature = computed(() =>
    JSON.stringify(
      resolution.value.all
        .filter((resolved) => resolved.hasChildren)
        .map((resolved) => [
          resolved.key,
          typeof resolved.task.collapsed === 'boolean' ? resolved.task.collapsed : null,
        ]),
    ),
  )

  watch(collapsedSignature, syncCollapsedState, { immediate: true })

  watch(options.defaultExpandAll, (expandAll) => {
    if (!expandAll) return
    const next = new Set(collapsedKeys.value)
    for (const resolved of resolution.value.all) {
      if (resolved.hasChildren) next.delete(resolved.key)
    }
    collapsedKeys.value = next
  })

  const rows = computed<GanttRow[]>(() => {
    const result: GanttRow[] = []

    function walk(nodes: ResolvedTask[], depth: number) {
      for (const node of nodes) {
        const expanded = !collapsedKeys.value.has(node.key)
        result.push({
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
        })

        if (expanded) walk(node.children, depth + 1)
      }
    }

    walk(resolution.value.roots, 0)
    return result
  })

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
    toggleTask,
    expandAncestors,
  }
}
