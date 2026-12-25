import { usePointerDrag, useRaf } from '@wuhu-vue-ui/core'
import { ref, watch, type Ref } from 'vue'
import type { OrgTreeNodeEntry } from '../context'
import type {
  OrgTreeDragEndEvent,
  OrgTreeDragPosition,
  OrgTreeNode,
  OrgTreeProps,
  OrgTreeReparentEvent,
} from '../types'
import { nodeId, nodeKey } from '../utils'
import type { OrgTreeIndexApi, useOrgTreeViewport } from './useOrgTreeViewport'

const DRAG_THRESHOLD = 4

interface PointerState {
  mode: 'pan' | 'node'
  pointerId: number
  startX: number
  startY: number
  lastX: number
  lastY: number
  active: boolean
  node: OrgTreeNode | null
  nodeKey: string | null
  capture: HTMLElement | null
}

export interface OrgTreeInteractionEmitter {
  (event: 'pan', translate: { x: number; y: number }): void
  (event: 'node-click', node: OrgTreeNode, domEvent: MouseEvent): void
  (event: 'node-dblclick', node: OrgTreeNode, domEvent: MouseEvent): void
  (event: 'node-drag-start', node: OrgTreeNode): void
  (event: 'node-drag', node: OrgTreeNode, position: OrgTreeDragPosition): void
  (event: 'node-drag-end', payload: OrgTreeDragEndEvent): void
  (event: 'node-reparent', payload: OrgTreeReparentEvent): void
}

export function isInteractiveTarget(target: Element | null): boolean {
  return Boolean(target?.closest('button, a, input, textarea, select, [data-org-no-drag]'))
}

export function useOrgTreeInteraction(
  props: OrgTreeProps,
  viewportRef: Ref<HTMLElement | undefined>,
  unmounted: Ref<boolean>,
  index: OrgTreeIndexApi,
  viewport: ReturnType<typeof useOrgTreeViewport>,
  closeMenu: (restoreFocus?: boolean) => void,
  emit: OrgTreeInteractionEmitter,
) {
  const isPanning = ref(false)
  const draggingKey = ref<string | null>(null)
  const dropKey = ref<string | null>(null)

  let pointerState: PointerState | null = null
  let lastDragAt = 0
  let dragRequest = 0
  let pendingMove: { clientX: number; clientY: number; target: EventTarget | null } | null = null
  let moveCoalescing = false

  function entryFromElement(element: Element | null): OrgTreeNodeEntry | null {
    const key = element?.closest('.w-org-tree__node-card')?.getAttribute('data-org-key')
    return key != null ? (index.indexState.value.byKey.get(key) ?? null) : null
  }

  function resolveEntryAt(
    clientX: number,
    clientY: number,
    fallback: EventTarget | null,
  ): OrgTreeNodeEntry | null {
    let element: Element | null = null
    if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'function') {
      try {
        element = document.elementFromPoint(clientX, clientY)
      } catch {
        element = null
      }
    }
    if (!element && typeof Element !== 'undefined' && fallback instanceof Element) {
      element = fallback
    }
    return entryFromElement(element)
  }

  function isBlankViewportPoint(clientX: number, clientY: number): boolean {
    const el = viewportRef.value
    if (!el) return false
    const rect = el.getBoundingClientRect()
    if (rect.width === 0 && rect.height === 0) return false
    return (
      clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom
    )
  }

  function canDrop(dragKey: string, entry: OrgTreeNodeEntry): boolean {
    if (props.disabled || entry.key === dragKey || entry.node.disabled) return false

    const parentMap = index.indexState.value.parentOf
    const currentKeys = index.keys.value
    const currentParent = parentMap.get(dragKey) ?? null
    if (currentParent && nodeKey(currentParent, currentKeys) === entry.key) return false

    let parent = parentMap.get(entry.key) ?? null
    while (parent) {
      const parentKey = nodeKey(parent, currentKeys)
      if (parentKey === dragKey) return false
      parent = parentMap.get(parentKey) ?? null
    }
    return true
  }

  function ensureChildren(node: OrgTreeNode): OrgTreeNode[] {
    const field = index.keys.value.children
    const value = node[field]
    if (Array.isArray(value)) return value as OrgTreeNode[]
    const children: OrgTreeNode[] = []
    node[field] = children
    return children
  }

  function detachNode(node: OrgTreeNode, key: string): boolean {
    const entry = index.indexState.value.byKey.get(key)
    const list = entry?.parent
      ? ensureChildren(entry.parent)
      : Array.isArray(props.data)
        ? props.data
        : null
    if (!list) return false
    const idx = list.indexOf(node)
    if (idx === -1) return false
    list.splice(idx, 1)
    return true
  }

  function reparentNode(node: OrgTreeNode, key: string, parent: OrgTreeNode): boolean {
    if (!detachNode(node, key)) return false
    ensureChildren(parent).push(node)
    index.bumpDataVersion()
    index.ensureParentExpanded(parent)
    return true
  }

  function moveNodeToRoot(node: OrgTreeNode, key: string): boolean {
    if (!Array.isArray(props.data)) return false
    const entry = index.indexState.value.byKey.get(key)
    if (!entry || entry.parent === null) return false
    if (props.onlyOneNode && props.data.some((root) => root !== node)) return false
    if (!detachNode(node, key)) return false
    props.data.push(node)
    index.bumpDataVersion()
    return true
  }

  async function finishNodeDrag(
    node: OrgTreeNode,
    key: string,
    target: OrgTreeNodeEntry | null,
    rootDrop: boolean,
  ) {
    const request = ++dragRequest
    let canceled = false

    if (target) {
      if (!canDrop(key, target)) {
        canceled = true
      } else if (props.beforeDragEnd) {
        try {
          const allowed = await props.beforeDragEnd(node, target.node)
          if (request !== dragRequest || unmounted.value) return
          if (!allowed) canceled = true
        } catch {
          if (request !== dragRequest || unmounted.value) return
          canceled = true
        }
      }
    } else if (!rootDrop || !props.dropOnEmpty) {
      canceled = true
    }

    if (request !== dragRequest || unmounted.value) return

    const previousEntry = index.indexState.value.byKey.get(key)
    const previousParent = previousEntry?.parent ?? null
    const targetValid =
      !target || index.indexState.value.byKey.get(target.key)?.node === target.node
    if (
      canceled ||
      previousEntry?.node !== node ||
      !targetValid ||
      (target && !canDrop(key, target))
    ) {
      emit('node-drag-end', { node, parent: previousParent, canceled: true, changed: false })
      return
    }

    const parent = target?.node ?? null
    let changed: boolean

    if (props.mutateData) {
      changed = parent ? reparentNode(node, key, parent) : moveNodeToRoot(node, key)
    } else {
      const canMoveToRoot =
        Array.isArray(props.data) &&
        previousParent !== null &&
        !(props.onlyOneNode && props.data.some((root) => root !== node))
      changed = parent ? parent !== previousParent : canMoveToRoot
      if (changed) {
        emit('node-reparent', {
          id: nodeId(node, index.keys.value),
          node,
          parent,
          previousParent,
        })
        if (parent) index.ensureParentExpanded(parent)
      }
    }

    emit('node-drag-end', { node, parent, canceled: !changed, changed })
  }

  function applyPointerMove(clientX: number, clientY: number, target: EventTarget | null) {
    const state = pointerState
    if (!state || !state.active) return

    if (state.mode === 'pan') {
      viewport.setTranslation(
        viewport.translate.x + clientX - state.lastX,
        viewport.translate.y + clientY - state.lastY,
        true,
      )
      state.lastX = clientX
      state.lastY = clientY
      emit('pan', { x: viewport.translate.x, y: viewport.translate.y })
      return
    }

    if (state.node && state.nodeKey) {
      const entry = resolveEntryAt(clientX, clientY, target)
      dropKey.value = entry && canDrop(state.nodeKey, entry) ? entry.key : null
      emit('node-drag', state.node, { x: clientX, y: clientY })
    }
  }

  const moveRaf = useRaf(() => {
    if (pendingMove) {
      const move = pendingMove
      pendingMove = null
      applyPointerMove(move.clientX, move.clientY, move.target)
      moveRaf.schedule()
      return
    }
    moveCoalescing = false
  })

  function clearPendingMove() {
    moveRaf.cancel()
    pendingMove = null
    moveCoalescing = false
  }

  function flushPendingMove() {
    const move = pendingMove
    clearPendingMove()
    if (move) applyPointerMove(move.clientX, move.clientY, move.target)
  }

  function handlePointerMove(event: PointerEvent) {
    const state = pointerState
    if (!state || event.pointerId !== state.pointerId) return

    if (!state.active) {
      if (Math.hypot(event.clientX - state.startX, event.clientY - state.startY) < DRAG_THRESHOLD) {
        return
      }
      state.active = true
      if (state.mode === 'pan') {
        isPanning.value = true
        viewport.beginPan()
      } else if (state.node && state.nodeKey) {
        draggingKey.value = state.nodeKey
        emit('node-drag-start', state.node)
      }
      applyPointerMove(event.clientX, event.clientY, event.target)
      if (typeof requestAnimationFrame === 'function') {
        moveCoalescing = true
        moveRaf.schedule()
      }
      return
    }

    if (typeof requestAnimationFrame !== 'function' || !moveCoalescing) {
      applyPointerMove(event.clientX, event.clientY, event.target)
      if (typeof requestAnimationFrame === 'function') {
        moveCoalescing = true
        moveRaf.schedule()
      }
      return
    }

    pendingMove = { clientX: event.clientX, clientY: event.clientY, target: event.target }
  }

  function handlePointerUp(event: PointerEvent) {
    const state = pointerState
    if (!state || event.pointerId !== state.pointerId) return

    if (!state.active) {
      finishPointer()
      return
    }

    flushPendingMove()

    if (state.mode === 'pan') {
      emit('pan', { x: viewport.translate.x, y: viewport.translate.y })
      finishPointer()
      return
    }

    const { node, nodeKey: nodeKeyValue } = state
    const entry = resolveEntryAt(event.clientX, event.clientY, event.target)
    const rootDrop = !entry && isBlankViewportPoint(event.clientX, event.clientY)
    finishPointer()

    if (node && nodeKeyValue) {
      void finishNodeDrag(node, nodeKeyValue, entry, rootDrop)
    }
  }

  function handlePointerCancel(event: PointerEvent) {
    if (!pointerState || event.pointerId !== pointerState.pointerId) return
    cancelInteraction()
  }

  function handleInteractionKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    event.preventDefault()
    cancelInteraction()
  }

  function finishPointer() {
    clearPendingMove()
    const state = pointerState
    pointerState = null
    isPanning.value = false
    draggingKey.value = null
    dropKey.value = null
    viewport.endPan()

    drag.stop()
    window.removeEventListener('keydown', handleInteractionKeydown)

    if (state?.capture) {
      try {
        state.capture.releasePointerCapture(state.pointerId)
      } catch {
        // Already released.
      }
    }

    if (state?.active) lastDragAt = Date.now()
  }

  const drag = usePointerDrag({
    onMove: handlePointerMove,
    onEnd: handlePointerUp,
    onCancel: handlePointerCancel,
  })

  function cancelInteraction() {
    const state = pointerState
    if (!state) return
    const { active, mode, node, nodeKey: key } = state
    finishPointer()

    if (active && mode === 'node' && node && key) {
      const parent = index.indexState.value.byKey.get(key)?.parent ?? null
      emit('node-drag-end', { node, parent, canceled: true, changed: false })
    }
  }

  function handlePointerDown(event: PointerEvent) {
    if (pointerState || props.disabled || event.button !== 0) return

    const target = event.target as Element | null
    if (isInteractiveTarget(target)) return

    const entry = entryFromElement(target)
    const mode: PointerState['mode'] | null =
      entry && props.nodeDraggable && !entry.node.disabled ? 'node' : props.draggable ? 'pan' : null
    if (!mode) return

    event.preventDefault()
    closeMenu()

    const capture = viewportRef.value
    pointerState = {
      mode,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      active: false,
      node: entry?.node ?? null,
      nodeKey: entry?.key ?? null,
      capture: capture ?? null,
    }

    try {
      capture?.setPointerCapture(event.pointerId)
    } catch {
      // Best-effort pointer capture.
    }

    drag.start(event)
    window.addEventListener('keydown', handleInteractionKeydown)
  }

  function resolveClickableEntry(event: MouseEvent): OrgTreeNodeEntry | null {
    if (props.disabled || Date.now() - lastDragAt < 120) return null
    const target = event.target as Element | null
    if (isInteractiveTarget(target)) return null
    const entry = entryFromElement(target)
    return entry && !entry.node.disabled ? entry : null
  }

  function handleClick(event: MouseEvent) {
    const entry = resolveClickableEntry(event)
    if (!entry) return
    focusEntry(entry)
    index.selectNode(entry.node)
    emit('node-click', entry.node, event)
  }

  function handleDoubleClick(event: MouseEvent) {
    const entry = resolveClickableEntry(event)
    if (entry) emit('node-dblclick', entry.node, event)
  }

  function focusEntry(entry: OrgTreeNodeEntry | undefined) {
    if (entry) index.getCardElement(entry.key)?.focus({ preventScroll: true })
  }

  function handleKeydown(event: KeyboardEvent) {
    if (props.disabled) return
    const target = event.target as Element | null
    if (isInteractiveTarget(target)) return

    const entry = entryFromElement(target)
    if (!entry) return

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      index.selectNode(entry.node)
      return
    }

    const entries = index.visibleEntries.value
    const pos = index.visibleIndexByKey.value.get(entry.key) ?? -1

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (entries.length === 0) return
      const nextPos = Math.min(
        Math.max(pos + (event.key === 'ArrowDown' ? 1 : -1), 0),
        entries.length - 1,
      )
      focusEntry(entries[nextPos])
      return
    }

    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      focusEntry(event.key === 'Home' ? entries[0] : entries[entries.length - 1])
      return
    }

    if (event.key === 'ArrowRight') {
      if (entry.hasChildren && !index.isExpanded(entry)) {
        event.preventDefault()
        index.toggleNode(entry.node)
        return
      }
      if (index.isExpanded(entry)) {
        event.preventDefault()
        const child = entries[pos + 1]
        if (child && child.parent === entry.node) focusEntry(child)
      }
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      if (entry.hasChildren && index.isExpanded(entry)) {
        index.toggleNode(entry.node)
        return
      }
      if (entry.parent) {
        const parentPos = index.visibleIndexByKey.value.get(nodeKey(entry.parent, index.keys.value))
        if (parentPos !== undefined) focusEntry(entries[parentPos])
      }
    }
  }

  function handleFocusIn(event: FocusEvent) {
    const key = (event.target as Element | null)
      ?.closest('.w-org-tree__node-card')
      ?.getAttribute('data-org-key')
    if (key) index.focusedKey.value = key
  }

  watch(
    () => [props.disabled, props.draggable, props.nodeDraggable] as const,
    ([disabled, draggable, nodeDraggable]) => {
      if (!pointerState) return
      if (
        disabled ||
        (pointerState.mode === 'pan' && !draggable) ||
        (pointerState.mode === 'node' && !nodeDraggable)
      ) {
        cancelInteraction()
      }
    },
  )

  function cleanup() {
    dragRequest += 1
    clearPendingMove()
    cancelInteraction()
  }

  return {
    isPanning,
    draggingKey,
    dropKey,
    entryFromElement,
    focusEntry,
    handlePointerDown,
    handleClick,
    handleDoubleClick,
    handleKeydown,
    handleFocusIn,
    cleanup,
  }
}
