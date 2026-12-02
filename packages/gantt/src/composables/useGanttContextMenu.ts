import { clampToViewport, useDismissable, useKeyboardNavigation } from '@wuhu-vue-ui/core'
import { computed, nextTick, onScopeDispose, ref, shallowRef } from 'vue'
import type {
  GanttContextMenuItem,
  GanttContextMenuItems,
  GanttContextMenuSelectEvent,
  GanttRow,
  GanttTask,
} from '../types'

export interface GanttContextMenuState {
  row: GanttRow
  x: number
  y: number
  items: GanttContextMenuItem[]
}

export interface UseGanttContextMenuOptions {
  items: () => GanttContextMenuItems | undefined
  hasCustomSlot: () => boolean
  onContextMenu: (task: GanttTask, event: MouseEvent) => void
  onSelect: (event: GanttContextMenuSelectEvent) => void
  onSelectRow: (row: GanttRow) => void
  onHideTooltip: () => void
}

export function useGanttContextMenu(options: UseGanttContextMenuOptions) {
  const menuRef = ref<HTMLElement>()
  const state = shallowRef<GanttContextMenuState | null>(null)
  const triggerRef = shallowRef<HTMLElement | null>(null)

  const items = computed(() => state.value?.items ?? [])
  const enabledItems = computed(() => items.value.filter((item) => !item.divider && !item.disabled))

  function resolveItems(task: GanttTask): GanttContextMenuItem[] {
    const source = options.items()
    if (!source) return []
    return typeof source === 'function' ? source(task) : source
  }

  function menuButtons(): HTMLButtonElement[] {
    return Array.from(
      menuRef.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
    )
  }

  function clamp() {
    const current = state.value
    const menu = menuRef.value
    if (!current || !menu) return

    const next = clampToViewport(current.x, current.y, menu.getBoundingClientRect(), { margin: 8 })
    if (next.x !== current.x || next.y !== current.y) {
      state.value = { ...current, x: next.x, y: next.y }
    }
  }

  const navigation = useKeyboardNavigation({
    items: enabledItems,
    activeIndex: () => {
      const buttons = menuButtons()
      return buttons.indexOf(document.activeElement as HTMLButtonElement)
    },
    onHighlight: (index) => {
      menuButtons()[index]?.focus({ preventScroll: true })
    },
  })

  const dismiss = useDismissable({
    ignore: menuRef,
    resize: true,
    scroll: true,
    onDismiss: (reason) => close(reason === 'escape'),
  })

  function open(row: GanttRow, event: MouseEvent) {
    options.onContextMenu(row.task, event)

    const resolved = resolveItems(row.task)
    if (!options.hasCustomSlot() && !resolved.some((item) => !item.divider)) return

    event.preventDefault()
    event.stopPropagation()
    options.onHideTooltip()
    options.onSelectRow(row)

    triggerRef.value = event.currentTarget as HTMLElement | null
    const anchor =
      event.clientX === 0 && event.clientY === 0
        ? triggerRef.value?.getBoundingClientRect()
        : undefined

    state.value = {
      row,
      x: anchor ? anchor.left : event.clientX,
      y: anchor ? anchor.bottom : event.clientY,
      items: resolved,
    }
    dismiss.start()

    nextTick(() => {
      clamp()
      navigation.first()
    })
  }

  function close(restoreFocus = false) {
    const trigger = triggerRef.value
    state.value = null
    triggerRef.value = null
    dismiss.stop()

    if (restoreFocus) nextTick(() => trigger?.focus({ preventScroll: true }))
  }

  function select(item: GanttContextMenuItem) {
    const current = state.value
    if (!current || item.disabled || item.divider) return

    options.onSelect({ item, task: current.row.task, row: current.row })
    close(true)
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Tab') {
      close()
      return
    }
    navigation.handleKeydown(event)
  }

  onScopeDispose(() => {
    dismiss.stop()
  })

  return {
    menuRef,
    state,
    items,
    open,
    close,
    select,
    handleKeydown,
  }
}
