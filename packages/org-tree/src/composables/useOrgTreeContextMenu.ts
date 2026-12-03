import { clampToViewport, useDismissable, useKeyboardNavigation } from '@wuhu-vue-ui/core'
import { computed, nextTick, ref, type CSSProperties, type Ref } from 'vue'
import type { OrgTreeNodeEntry } from '../context'
import type { OrgTreeMenuItem, OrgTreeNode, OrgTreeProps } from '../types'
import { isInteractiveTarget } from './useOrgTreeInteraction'
import type { OrgTreeIndexApi } from './useOrgTreeViewport'

export interface OrgTreeMenuState {
  visible: boolean
  x: number
  y: number
  node: OrgTreeNode | null
}

export interface OrgTreeMenuEmitter {
  (event: 'node-contextmenu', node: OrgTreeNode, domEvent: MouseEvent): void
  (event: 'menu-click', command: string, node: OrgTreeNode): void
}

export function useOrgTreeContextMenu(
  props: OrgTreeProps,
  unmounted: Ref<boolean>,
  index: OrgTreeIndexApi,
  entryFromElement: (element: Element | null) => OrgTreeNodeEntry | null,
  focusEntry: (entry: OrgTreeNodeEntry | undefined) => void,
  emit: OrgTreeMenuEmitter,
) {
  const menu = ref<OrgTreeMenuState>({ visible: false, x: 0, y: 0, node: null })
  const menuRef = ref<HTMLElement | null>(null)
  const menuTriggerKey = ref<string | null>(null)

  const menuItems = computed<OrgTreeMenuItem[]>(() =>
    props.contextMenu === false ? [] : (props.contextMenu ?? []),
  )

  const menuStyle = computed<CSSProperties>(() => ({
    left: `${menu.value.x}px`,
    top: `${menu.value.y}px`,
  }))

  function menuButtons(): HTMLButtonElement[] {
    return Array.from(
      menuRef.value?.querySelectorAll<HTMLButtonElement>('.w-org-tree__menu-item:not(:disabled)') ??
        [],
    )
  }

  const menuNavigation = useKeyboardNavigation({
    items: () => menuItems.value,
    activeIndex: () => menuButtons().indexOf(document.activeElement as HTMLButtonElement),
    onHighlight: (idx) => menuButtons()[idx]?.focus({ preventScroll: true }),
  })

  function closeMenu(restoreFocus = false) {
    if (!menu.value.visible) return
    const triggerKey = menuTriggerKey.value
    menu.value = { ...menu.value, visible: false, node: null }
    menuDismiss.stop()
    menuTriggerKey.value = null
    if (restoreFocus && triggerKey && !unmounted.value) {
      nextTick(() => focusEntry(index.indexState.value.byKey.get(triggerKey)))
    }
  }

  const menuDismiss = useDismissable({
    ignore: menuRef,
    onDismiss: (reason) => closeMenu(reason === 'escape'),
  })

  function handleMenuKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      closeMenu(true)
      return
    }
    menuNavigation.handleKeydown(event)
  }

  function handleContextMenu(event: MouseEvent) {
    if (props.disabled || props.contextMenu === false) return

    const target = event.target as Element | null
    if (isInteractiveTarget(target)) return

    const entry = entryFromElement(target)
    if (!entry || entry.node.disabled || menuItems.value.length === 0) return

    event.preventDefault()

    const anchor =
      event.clientX === 0 && event.clientY === 0
        ? target?.closest<HTMLElement>('.w-org-tree__node-card')?.getBoundingClientRect()
        : undefined

    menuTriggerKey.value = entry.key
    menu.value = {
      visible: true,
      x: anchor ? anchor.left : event.clientX,
      y: anchor ? anchor.bottom : event.clientY,
      node: entry.node,
    }
    menuDismiss.start()

    nextTick(() => {
      const menuElement = menuRef.value
      if (!menuElement) return
      const next = clampToViewport(
        menu.value.x,
        menu.value.y,
        menuElement.getBoundingClientRect(),
        { margin: 8 },
      )
      menu.value = { ...menu.value, ...next }
      menuNavigation.first()
    })

    emit('node-contextmenu', entry.node, event)
  }

  function handleMenuItem(item: OrgTreeMenuItem) {
    const node = menu.value.node
    closeMenu(true)
    if (!node || item.disabled) return
    emit('menu-click', item.command, node)
  }

  return {
    menu,
    menuRef,
    menuItems,
    menuStyle,
    closeMenu,
    handleContextMenu,
    handleMenuKeydown,
    handleMenuItem,
  }
}
