import { computed, markRaw, nextTick, onScopeDispose, ref, watch, type ComputedRef } from 'vue'
import type { ContextMenuActionItem, ContextMenuItem, ContextMenuKey } from './types'
import {
  computeSubmenuPlacement,
  type MenuPosition,
  type SubmenuSide,
} from './useContextMenuPosition'

export interface SubmenuLevel {
  parentKey: ContextMenuKey
  label: string
  items: ContextMenuItem[]
  activeIndex: number | null
  triggerRect: DOMRect
  position: MenuPosition
  side: SubmenuSide
}

const HOVER_OPEN_DELAY = 90
const HOVER_CLOSE_DELAY = 140

const DEFAULT_SUBMENU_WIDTH = 140
const DEFAULT_SUBMENU_HEIGHT = 120

function createEmptyRect(): DOMRect {
  return {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect
}

export function isActionItem(item: ContextMenuItem): item is ContextMenuActionItem {
  return item.type === undefined || item.type === 'item'
}

export function getActionItems(items: ContextMenuItem[]): ContextMenuActionItem[] {
  return items.filter(isActionItem)
}

export function getEnabledItems(items: ContextMenuItem[]): ContextMenuActionItem[] {
  return getActionItems(items).filter((item) => !item.disabled)
}

export function hasSubmenu(item: ContextMenuActionItem): boolean {
  return Array.isArray(item.children) && hasActionableItems(item.children)
}

export function hasActionableItems(items: ContextMenuItem[]): boolean {
  return items.some((item) => isActionItem(item))
}

export interface UseContextMenuTreeOptions {
  rootItems: ComputedRef<ContextMenuItem[]>
  baseId: string
  getSubmenuElement: (depth: number) => HTMLElement | undefined
  getItemElement: (level: number, itemId: string) => HTMLElement | undefined
  onSelectLeaf: (item: ContextMenuActionItem) => void
}

/**
 * Manages the active highlight and open submenu stack for a multi-level
 * context menu while keeping DOM focus anchored on the root panel.
 */
export function useContextMenuTree(options: UseContextMenuTreeOptions) {
  const rootActiveIndex = ref<number | null>(null)
  const submenus = ref<SubmenuLevel[]>([])

  let openTimer: ReturnType<typeof setTimeout> | undefined
  let closeTimer: ReturnType<typeof setTimeout> | undefined

  function clearHoverTimers() {
    if (openTimer !== undefined) {
      clearTimeout(openTimer)
      openTimer = undefined
    }
    if (closeTimer !== undefined) {
      clearTimeout(closeTimer)
      closeTimer = undefined
    }
  }

  function levelItems(level: number): ContextMenuItem[] {
    if (level === 0) return options.rootItems.value
    return submenus.value[level - 1]?.items ?? []
  }

  function levelEnabledItems(level: number): ContextMenuActionItem[] {
    return getEnabledItems(levelItems(level))
  }

  function itemId(level: number, item: ContextMenuActionItem): string {
    const actions = getActionItems(levelItems(level))
    const idx = actions.indexOf(item)
    return level === 0
      ? `${options.baseId}-item-${idx}`
      : `${options.baseId}-sub-${level}-item-${idx}`
  }

  function getActiveIndex(level: number): number | null {
    if (level === 0) return rootActiveIndex.value
    return submenus.value[level - 1]?.activeIndex ?? null
  }

  function setActiveIndex(level: number, index: number | null) {
    if (level === 0) {
      rootActiveIndex.value = index
      return
    }
    const target = submenus.value[level - 1]
    if (target) target.activeIndex = index
  }

  const deepestLevel = computed(() => submenus.value.length)
  const hasOpenSubmenu = computed(() => submenus.value.length > 0)

  function activeItemIdAt(level: number): string | undefined {
    const idx = getActiveIndex(level)
    if (idx === null) return undefined
    const item = levelEnabledItems(level)[idx]
    return item ? itemId(level, item) : undefined
  }

  const activeItemId = computed(() => activeItemIdAt(deepestLevel.value))

  function openSubmenuKeyAt(level: number): ContextMenuKey | null {
    return submenus.value[level]?.parentKey ?? null
  }

  function closeSubmenusFrom(depth: number) {
    clearHoverTimers()
    if (submenus.value.length > depth) {
      submenus.value = submenus.value.slice(0, depth)
    }
  }

  function reset() {
    clearHoverTimers()
    rootActiveIndex.value = null
    submenus.value = []
  }

  function repositionSubmenu(depth: number) {
    const level = submenus.value[depth]
    const el = options.getSubmenuElement(depth)
    if (!level || !el) return

    const placement = computeSubmenuPlacement(level.triggerRect, {
      width: el.offsetWidth || DEFAULT_SUBMENU_WIDTH,
      height: el.offsetHeight || DEFAULT_SUBMENU_HEIGHT,
    })
    level.position = { x: placement.x, y: placement.y }
    level.side = placement.side
  }

  function openSubmenu(
    level: number,
    item: ContextMenuActionItem,
    triggerEl: HTMLElement | undefined,
    focusFirst: boolean,
  ) {
    if (item.disabled || !hasSubmenu(item)) return

    clearHoverTimers()
    const enabledInParent = levelEnabledItems(level)
    const parentIdx = enabledInParent.indexOf(item)
    if (parentIdx >= 0) setActiveIndex(level, parentIdx)

    const rect =
      triggerEl?.getBoundingClientRect() ??
      options.getItemElement(level, itemId(level, item))?.getBoundingClientRect() ??
      createEmptyRect()

    const initial = computeSubmenuPlacement(rect, {
      width: DEFAULT_SUBMENU_WIDTH,
      height: DEFAULT_SUBMENU_HEIGHT,
    })
    const childEnabled = getEnabledItems(item.children!)

    const nextLevel: SubmenuLevel = {
      parentKey: item.key,
      label: item.label,
      items: markRaw(item.children!.slice()),
      activeIndex: focusFirst && childEnabled.length > 0 ? 0 : null,
      triggerRect: rect,
      position: { x: initial.x, y: initial.y },
      side: initial.side,
    }

    submenus.value = [...submenus.value.slice(0, level), nextLevel]

    nextTick(() => {
      repositionSubmenu(level)
    })
  }

  function closeDeepestSubmenu(): boolean {
    if (submenus.value.length === 0) return false
    clearHoverTimers()
    submenus.value = submenus.value.slice(0, -1)
    return true
  }

  function handleItemPointerEnter(
    level: number,
    item: ContextMenuActionItem,
    triggerEl?: HTMLElement,
  ) {
    clearHoverTimers()
    if (item.disabled) return

    const enabled = levelEnabledItems(level)
    const idx = enabled.indexOf(item)
    if (idx >= 0) setActiveIndex(level, idx)

    if (hasSubmenu(item)) {
      if (openSubmenuKeyAt(level) === item.key) return
      openTimer = setTimeout(() => {
        openTimer = undefined
        openSubmenu(level, item, triggerEl, false)
      }, HOVER_OPEN_DELAY)
      return
    }

    if (submenus.value.length > level) {
      closeTimer = setTimeout(() => {
        closeTimer = undefined
        closeSubmenusFrom(level)
      }, HOVER_CLOSE_DELAY)
    }
  }

  function handlePanelPointerEnter(level: number) {
    if (level <= 0) return
    if (openTimer !== undefined) {
      clearTimeout(openTimer)
      openTimer = undefined
    }
    if (closeTimer !== undefined) {
      clearTimeout(closeTimer)
      closeTimer = undefined
      const parentLevel = level - 1
      const parentKey = openSubmenuKeyAt(parentLevel)
      if (parentKey !== null) {
        const parentIdx = levelEnabledItems(parentLevel).findIndex((item) => item.key === parentKey)
        if (parentIdx >= 0) setActiveIndex(parentLevel, parentIdx)
      }
    }
  }

  function activateItem(level: number, item: ContextMenuActionItem, triggerEl?: HTMLElement) {
    if (item.disabled) return
    if (hasSubmenu(item)) {
      openSubmenu(level, item, triggerEl, true)
      return
    }
    options.onSelectLeaf(item)
  }

  function moveActive(level: number, direction: 1 | -1 | 'first' | 'last') {
    const enabled = levelEnabledItems(level)
    if (enabled.length === 0) return

    const current = getActiveIndex(level)
    let next: number

    if (direction === 'first') {
      next = 0
    } else if (direction === 'last') {
      next = enabled.length - 1
    } else if (current === null) {
      next = direction === 1 ? 0 : enabled.length - 1
    } else {
      next = (current + direction + enabled.length) % enabled.length
    }

    setActiveIndex(level, next)
    if (submenus.value.length > level) closeSubmenusFrom(level)
    const nextItem = enabled[next]
    if (nextItem) {
      options.getItemElement(level, itemId(level, nextItem))?.scrollIntoView?.({
        block: 'nearest',
      })
    }
  }

  function handleKeydown(event: KeyboardEvent): boolean {
    const level = deepestLevel.value
    const enabled = levelEnabledItems(level)
    const currentIdx = getActiveIndex(level)
    const currentItem = currentIdx !== null ? enabled[currentIdx] : undefined

    switch (event.key) {
      case 'ArrowDown':
      case 'Down':
        event.preventDefault()
        moveActive(level, 1)
        return true
      case 'ArrowUp':
      case 'Up':
        event.preventDefault()
        moveActive(level, -1)
        return true
      case 'Home':
        event.preventDefault()
        moveActive(level, 'first')
        return true
      case 'End':
        event.preventDefault()
        moveActive(level, 'last')
        return true
      case 'ArrowRight':
        if (currentItem && hasSubmenu(currentItem)) {
          event.preventDefault()
          openSubmenu(
            level,
            currentItem,
            options.getItemElement(level, itemId(level, currentItem)),
            true,
          )
          return true
        }
        return false
      case 'ArrowLeft':
        if (hasOpenSubmenu.value) {
          event.preventDefault()
          closeDeepestSubmenu()
          return true
        }
        return false
      case 'Enter':
      case ' ':
        if (currentItem) {
          event.preventDefault()
          activateItem(
            level,
            currentItem,
            options.getItemElement(level, itemId(level, currentItem)),
          )
          return true
        }
        return false
      default:
        return false
    }
  }

  watch(options.rootItems, (nextRoot) => {
    const rootEnabled = getEnabledItems(nextRoot)
    if (rootActiveIndex.value !== null && rootActiveIndex.value >= rootEnabled.length) {
      rootActiveIndex.value = rootEnabled.length > 0 ? rootEnabled.length - 1 : null
    }

    if (submenus.value.length === 0) return

    let parentItems: ContextMenuItem[] = nextRoot
    const reconciled: SubmenuLevel[] = []
    for (const level of submenus.value) {
      const match = getActionItems(parentItems).find(
        (item) => item.key === level.parentKey && !item.disabled && hasSubmenu(item),
      )
      if (!match || !match.children) break
      const childEnabled = getEnabledItems(match.children)
      const nextActive =
        level.activeIndex !== null && level.activeIndex >= childEnabled.length
          ? childEnabled.length > 0
            ? childEnabled.length - 1
            : null
          : level.activeIndex
      reconciled.push({
        ...level,
        label: match.label,
        items: markRaw(match.children.slice()),
        activeIndex: nextActive,
      })
      parentItems = match.children
    }
    submenus.value = reconciled
  })

  onScopeDispose(clearHoverTimers)

  return {
    rootActiveIndex,
    submenus,
    hasOpenSubmenu,
    activeItemId,
    activeItemIdAt,
    itemId,
    getActiveIndex,
    openSubmenuKeyAt,
    openSubmenu,
    closeDeepestSubmenu,
    handleItemPointerEnter,
    handlePanelPointerEnter,
    activateItem,
    handleKeydown,
    reset,
  }
}
