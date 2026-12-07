import type {
  ContextMenuClasses,
  ContextMenuClassValue,
  ContextMenuExpose,
  ContextMenuItem,
  ContextMenuSelectDetails,
  ContextMenuStyles,
} from '@wuhu-vue-ui/context-menu'
import { computed, shallowRef, type Ref } from 'vue'
import type { OrgTreeNodeEntry } from '../context'
import type { OrgTreeClassValue, OrgTreeMenuItem, OrgTreeNode, OrgTreeProps } from '../types'
import { isInteractiveTarget } from './useOrgTreeInteraction'

export interface OrgTreeMenuEmitter {
  (event: 'node-contextmenu', node: OrgTreeNode, domEvent: MouseEvent): void
  (event: 'menu-click', command: string, node: OrgTreeNode): void
}

interface LegacyOrgTreeMenuItem extends OrgTreeMenuItem {
  key?: string
}

function resolveMenuKey(item: OrgTreeMenuItem, index: number): string {
  const legacy = item as LegacyOrgTreeMenuItem
  return item.command ?? legacy.key ?? String(index)
}

function mergeClassValue(base: string, extra?: OrgTreeClassValue): ContextMenuClassValue {
  if (!extra) return base
  if (typeof extra === 'string') return `${base} ${extra}`
  if (Array.isArray(extra)) return [base, ...extra]
  return [base, extra]
}

export function useOrgTreeContextMenu(
  props: OrgTreeProps,
  menuRef: Ref<ContextMenuExpose | undefined>,
  entryFromElement: (element: Element | null) => OrgTreeNodeEntry | null,
  emit: OrgTreeMenuEmitter,
) {
  const activeNode = shallowRef<OrgTreeNode | null>(null)

  const rawMenuItems = computed<OrgTreeMenuItem[]>(() =>
    props.contextMenu === false ? [] : (props.contextMenu ?? []),
  )

  const contextMenuItems = computed<ContextMenuItem[]>(() =>
    rawMenuItems.value.map((item, index) => ({
      key: resolveMenuKey(item, index),
      label: item.label,
      disabled: item.disabled,
    })),
  )

  const menuClasses = computed<ContextMenuClasses>(() => ({
    root: mergeClassValue('w-org-tree__menu', props.classes?.menu),
    item: mergeClassValue('w-org-tree__menu-item', props.classes?.menuItem),
  }))

  const menuStyles = computed<ContextMenuStyles>(() => ({
    root: props.styles?.menu,
    item: props.styles?.menuItem,
  }))

  function closeMenu() {
    menuRef.value?.close()
    activeNode.value = null
  }

  function handleContextMenu(event: MouseEvent) {
    if (props.disabled || props.contextMenu === false) return

    const target = event.target as Element | null
    if (isInteractiveTarget(target)) return

    const entry = entryFromElement(target)
    if (!entry || entry.node.disabled || rawMenuItems.value.length === 0) return

    const card = target?.closest<HTMLElement>('.w-org-tree__node-card') ?? null
    activeNode.value = entry.node
    const opened = menuRef.value?.open(event, card)
    if (opened) {
      emit('node-contextmenu', entry.node, event)
    } else {
      activeNode.value = null
    }
  }

  function handleMenuSelect({ item }: ContextMenuSelectDetails) {
    if (item.type === 'divider') return
    const node = activeNode.value
    if (!node) return
    const matched = rawMenuItems.value.find(
      (candidate, index) => resolveMenuKey(candidate, index) === String(item.key),
    )
    if (!matched || matched.disabled) return
    emit('menu-click', matched.command, node)
  }

  function handleMenuClose() {
    activeNode.value = null
  }

  return {
    contextMenuItems,
    menuClasses,
    menuStyles,
    closeMenu,
    handleContextMenu,
    handleMenuSelect,
    handleMenuClose,
  }
}
