import type {
  ContextMenuClasses,
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuSelectDetails,
} from '@wuhu-vue-ui/context-menu'
import { h, shallowRef, type Ref } from 'vue'
import type {
  GanttContextMenuItem,
  GanttContextMenuItems,
  GanttContextMenuSelectEvent,
  GanttRow,
  GanttTask,
} from '../types'

export interface UseGanttContextMenuOptions {
  menuRef: Ref<ContextMenuExpose | undefined>
  items: () => GanttContextMenuItems | undefined
  hasCustomSlot: () => boolean
  onContextMenu: (task: GanttTask, event: MouseEvent) => void
  onSelect: (event: GanttContextMenuSelectEvent) => void
  onSelectRow: (row: GanttRow) => void
  onHideTooltip: () => void
}

const MENU_CLASSES: ContextMenuClasses = {
  root: 'w-gantt__context-menu',
  item: 'w-gantt__context-menu-item',
  label: 'w-gantt__context-menu-label',
  suffix: 'w-gantt__context-menu-shortcut',
  divider: 'w-gantt__context-menu-divider',
}

function toContextMenuItems(items: GanttContextMenuItem[]): ContextMenuItem[] {
  return items.map((item) => {
    if (item.divider) {
      return { type: 'divider', key: item.key }
    }
    return {
      key: item.key,
      label: item.label ?? '',
      disabled: item.disabled,
      danger: item.danger,
      suffix: item.shortcut ? h('kbd', item.shortcut) : undefined,
    }
  })
}

export function useGanttContextMenu(options: UseGanttContextMenuOptions) {
  const activeRow = shallowRef<GanttRow | null>(null)
  const rawItems = shallowRef<GanttContextMenuItem[]>([])

  function resolveItems(task: GanttTask): GanttContextMenuItem[] {
    const source = options.items()
    if (!source) return []
    return typeof source === 'function' ? source(task) : source
  }

  function resolveContextMenuItems(): ContextMenuItem[] {
    return toContextMenuItems(rawItems.value)
  }

  function open(row: GanttRow, event: MouseEvent) {
    options.onContextMenu(row.task, event)

    const resolved = resolveItems(row.task)
    if (!options.hasCustomSlot() && !resolved.some((item) => !item.divider)) return

    event.stopPropagation()
    options.onHideTooltip()
    options.onSelectRow(row)

    activeRow.value = row
    rawItems.value = resolved
    const trigger = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
    const opened = options.menuRef.value?.open(event, trigger)
    if (!opened) {
      activeRow.value = null
      rawItems.value = []
    }
  }

  function close() {
    options.menuRef.value?.close()
    activeRow.value = null
    rawItems.value = []
  }

  function select(item: GanttContextMenuItem) {
    const row = activeRow.value
    if (!row || item.disabled || item.divider) return

    options.onSelect({ item, task: row.task, row })
    close()
  }

  function handleMenuSelect({ item }: ContextMenuSelectDetails) {
    if (item.type === 'divider') return
    const row = activeRow.value
    if (!row) return

    const original = rawItems.value.find((candidate) => candidate.key === String(item.key))
    if (!original || original.disabled || original.divider) return

    options.onSelect({ item: original, task: row.task, row })
  }

  function handleMenuClose() {
    activeRow.value = null
    rawItems.value = []
  }

  return {
    activeRow,
    menuClasses: MENU_CLASSES,
    resolveContextMenuItems,
    open,
    close,
    select,
    handleMenuSelect,
    handleMenuClose,
  }
}
