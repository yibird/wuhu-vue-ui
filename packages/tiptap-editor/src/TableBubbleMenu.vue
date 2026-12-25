<script setup lang="ts">
import type { Editor, EditorEvents } from '@tiptap/core'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { resolveScopedTheme } from './floating'
import {
  buildTableGrid,
  canReorderTableSlice,
  clearTableSliceContents,
  findTableCellHit,
  getTableBoundaries,
  getTableSliceRect,
  moveTableColumn,
  moveTableRow,
  selectTableSlice,
} from './tableHelpers'
import type { TiptapEditorLabels } from './types'

type HandleKind = 'row' | 'col'

interface TableMenuItem {
  id: string
  label: string
  shortcut?: string
  danger?: boolean
  disabled?: boolean
  action: () => void
}

interface HandleCoords {
  x: number
  y: number
}

interface DropIndicator {
  kind: HandleKind
  left: number
  top: number
  width: number
  height: number
}

const DRAG_THRESHOLD = 5

const props = defineProps<{
  editor: Editor
  labels: TiptapEditorLabels
  suppressed?: boolean
}>()

const scopedTheme = ref<'dark' | 'light' | undefined>(undefined)
const activeTable = shallowRef<HTMLTableElement | null>(null)
const rowIndex = ref<number | null>(null)
const colIndex = ref<number | null>(null)
const rowCoords = ref<HandleCoords | null>(null)
const colCoords = ref<HandleCoords | null>(null)

const menuKind = ref<HandleKind | null>(null)
const menuIndex = ref<number | null>(null)
const menuPos = ref<{ x: number; y: number }>({ x: 0, y: 0 })
const menuRef = ref<HTMLElement>()
const colHandleRef = ref<HTMLButtonElement>()
const rowHandleRef = ref<HTMLButtonElement>()
const hoveredHandle = ref(false)
const revision = ref(0)

const draggingKind = ref<HandleKind | null>(null)
const dropIndicator = ref<DropIndicator | null>(null)

let dragKind: HandleKind | null = null
let dragTable: HTMLTableElement | null = null
let dragFromIndex = -1
let dragInsertIndex = -1
let dragPointerId = -1
let dragStartX = 0
let dragStartY = 0
let dragLastX = 0
let dragLastY = 0
let dragMoved = false
let dragBoundaries: { index: number; pos: number }[] | null = null
let dragTableRect: DOMRect | null = null
let dragCleanup: (() => void) | null = null
let lastHoveredCell: HTMLTableCellElement | null = null
let viewportFrame = 0
let viewportListenersAttached = false
let hideTimer: ReturnType<typeof setTimeout> | undefined
let unmounted = false

function clearHideTimer() {
  if (hideTimer !== undefined) {
    clearTimeout(hideTimer)
    hideTimer = undefined
  }
}

function syncTheme() {
  if (props.editor.isDestroyed) return
  scopedTheme.value = resolveScopedTheme(props.editor.view.dom)
}

function getClipRect(): DOMRect | null {
  if (props.editor.isDestroyed) return null
  const scrollEl = props.editor.view.dom as HTMLElement
  return scrollEl.getBoundingClientRect()
}

function isPointVisibleInClip(x: number, y: number, clip: DOMRect | null): boolean {
  if (!clip) return true
  // Allow handle pills that straddle the top/left table edges right at the clip boundary.
  return x >= clip.left - 18 && x <= clip.right + 18 && y >= clip.top - 18 && y <= clip.bottom + 18
}

function updateHandlePositions() {
  const table = activeTable.value
  if (
    unmounted ||
    props.suppressed ||
    props.editor.isDestroyed ||
    !props.editor.isEditable ||
    !table ||
    !table.isConnected
  ) {
    rowCoords.value = null
    colCoords.value = null
    return
  }

  const clip = getClipRect()
  const tableRect = table.getBoundingClientRect()
  if (tableRect.width === 0 || tableRect.height === 0) {
    rowCoords.value = null
    colCoords.value = null
    return
  }

  const grid = buildTableGrid(table)

  if (rowIndex.value !== null) {
    const rRect = getTableSliceRect(table, 'row', rowIndex.value, grid)
    if (rRect) {
      const x = tableRect.left
      const y = rRect.top + rRect.height / 2
      rowCoords.value = isPointVisibleInClip(x, y, clip) ? { x, y } : null
    } else {
      rowCoords.value = null
    }
  } else {
    rowCoords.value = null
  }

  if (colIndex.value !== null) {
    const cRect = getTableSliceRect(table, 'col', colIndex.value, grid)
    if (cRect) {
      const x = cRect.left + cRect.width / 2
      const y = tableRect.top
      colCoords.value = isPointVisibleInClip(x, y, clip) ? { x, y } : null
    } else {
      colCoords.value = null
    }
  } else {
    colCoords.value = null
  }
}

function hideHandles() {
  clearHideTimer()
  lastHoveredCell = null
  activeTable.value = null
  rowIndex.value = null
  colIndex.value = null
  rowCoords.value = null
  colCoords.value = null
}

function scheduleHide() {
  if (menuKind.value || draggingKind.value || hoveredHandle.value) return
  clearHideTimer()
  hideTimer = setTimeout(() => {
    hideTimer = undefined
    if (!menuKind.value && !draggingKind.value && !hoveredHandle.value) {
      hideHandles()
    }
  }, 160)
}

function setActiveCell(table: HTMLTableElement, nextRow: number, nextCol: number) {
  clearHideTimer()
  syncTheme()
  activeTable.value = table
  rowIndex.value = nextRow
  colIndex.value = nextCol
  updateHandlePositions()
}

function syncFromSelection() {
  if (
    unmounted ||
    props.suppressed ||
    props.editor.isDestroyed ||
    !props.editor.isEditable ||
    menuKind.value ||
    draggingKind.value
  ) {
    return
  }

  if (!props.editor.isActive('table')) {
    if (!menuKind.value && !hoveredHandle.value) {
      updateHandlePositions()
    }
    return
  }

  try {
    const { from } = props.editor.state.selection
    const domAtPos = props.editor.view.domAtPos(from)
    const node = domAtPos.node instanceof Element ? domAtPos.node : domAtPos.node.parentElement
    const hit = findTableCellHit(node, props.editor.view.dom as HTMLElement)
    if (hit) {
      lastHoveredCell = hit.cell
      setActiveCell(hit.table, hit.rowIndex, hit.colIndex)
    } else {
      updateHandlePositions()
    }
  } catch {
    updateHandlePositions()
  }
}

function closeMenu(restoreFocus = false) {
  const prevKind = menuKind.value
  menuKind.value = null
  menuIndex.value = null
  if (restoreFocus && prevKind) {
    const btn = prevKind === 'col' ? colHandleRef.value : rowHandleRef.value
    btn?.focus({ preventScroll: true })
  }
}

function positionMenu(kind: HandleKind) {
  const btn = kind === 'col' ? colHandleRef.value : rowHandleRef.value
  const menu = menuRef.value
  if (!btn || !menu) return

  const anchor = btn.getBoundingClientRect()
  const rect = menu.getBoundingClientRect()
  const margin = 8
  const gap = 6

  let x = kind === 'col' ? anchor.left : anchor.right + gap
  let y = kind === 'col' ? anchor.bottom + gap : anchor.top

  if (x + rect.width > window.innerWidth - margin) {
    x = kind === 'col' ? anchor.right - rect.width : anchor.left - rect.width - gap
  }
  if (y + rect.height > window.innerHeight - margin) {
    y = Math.max(margin, window.innerHeight - rect.height - margin)
  }

  menuPos.value = {
    x: Math.max(margin, Math.round(x)),
    y: Math.max(margin, Math.round(y)),
  }
}

function openMenu(kind: HandleKind, focusFirst = false) {
  const table = activeTable.value
  const index = kind === 'col' ? colIndex.value : rowIndex.value
  if (!table || index === null || props.suppressed || !props.editor.isEditable) return

  syncTheme()
  if (menuKind.value === kind) {
    closeMenu(false)
    return
  }

  menuKind.value = kind
  menuIndex.value = index
  selectTableSlice(props.editor, table, kind, index)
  revision.value += 1

  const btn = kind === 'col' ? colHandleRef.value : rowHandleRef.value
  if (btn) {
    const rect = btn.getBoundingClientRect()
    menuPos.value = {
      x: Math.round(kind === 'col' ? rect.left : rect.right + 6),
      y: Math.round(kind === 'col' ? rect.bottom + 6 : rect.top),
    }
  }

  void nextTick(() => {
    positionMenu(kind)
    if (focusFirst) {
      menuRef.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    }
  })
}

const menuItems = computed<TableMenuItem[]>(() => {
  void revision.value
  const kind = menuKind.value
  const table = activeTable.value
  const index = menuIndex.value
  const editor = props.editor
  if (!kind || !table || index === null || editor.isDestroyed || !editor.isEditable) return []

  const runAction = (fn: () => void) => {
    closeMenu(false)
    fn()
    void nextTick(() => {
      if (!table.isConnected) {
        hideHandles()
      } else {
        updateHandlePositions()
      }
      revision.value += 1
    })
  }

  const items: TableMenuItem[] =
    kind === 'col'
      ? [
          {
            id: 'add-column-before',
            label: props.labels.addColumnBefore,
            disabled: !editor.can().addColumnBefore(),
            action: () => runAction(() => editor.chain().focus().addColumnBefore().run()),
          },
          {
            id: 'add-column-after',
            label: props.labels.addColumnAfter,
            disabled: !editor.can().addColumnAfter(),
            action: () => runAction(() => editor.chain().focus().addColumnAfter().run()),
          },
          {
            id: 'clear-contents',
            label: props.labels.clearContents ?? '清空内容',
            shortcut: 'Del',
            action: () =>
              runAction(() => {
                clearTableSliceContents(editor, table, 'col', index)
                editor.commands.focus()
              }),
          },
          {
            id: 'toggle-header-column',
            label: props.labels.toggleHeaderColumn,
            action: () => runAction(() => editor.chain().focus().toggleHeaderColumn().run()),
          },
        ]
      : [
          {
            id: 'add-row-before',
            label: props.labels.addRowBefore,
            disabled: !editor.can().addRowBefore(),
            action: () => runAction(() => editor.chain().focus().addRowBefore().run()),
          },
          {
            id: 'add-row-after',
            label: props.labels.addRowAfter,
            disabled: !editor.can().addRowAfter(),
            action: () => runAction(() => editor.chain().focus().addRowAfter().run()),
          },
          {
            id: 'clear-contents',
            label: props.labels.clearContents ?? '清空内容',
            shortcut: 'Del',
            action: () =>
              runAction(() => {
                clearTableSliceContents(editor, table, 'row', index)
                editor.commands.focus()
              }),
          },
          {
            id: 'toggle-header-row',
            label: props.labels.toggleHeaderRow,
            action: () => runAction(() => editor.chain().focus().toggleHeaderRow().run()),
          },
        ]

  if (editor.can().mergeCells()) {
    items.push({
      id: 'merge-cells',
      label: props.labels.mergeCells,
      action: () => runAction(() => editor.chain().focus().mergeCells().run()),
    })
  }
  if (editor.can().splitCell()) {
    items.push({
      id: 'split-cell',
      label: props.labels.splitCell,
      action: () => runAction(() => editor.chain().focus().splitCell().run()),
    })
  }

  items.push(
    kind === 'col'
      ? {
          id: 'delete-column',
          label: props.labels.deleteColumn,
          disabled: !editor.can().deleteColumn(),
          action: () => runAction(() => editor.chain().focus().deleteColumn().run()),
        }
      : {
          id: 'delete-row',
          label: props.labels.deleteRow,
          disabled: !editor.can().deleteRow(),
          action: () => runAction(() => editor.chain().focus().deleteRow().run()),
        },
    {
      id: 'delete-table',
      label: props.labels.deleteTable,
      danger: true,
      disabled: !editor.can().deleteTable(),
      action: () => runAction(() => editor.chain().focus().deleteTable().run()),
    },
  )

  return items
})

function updateDropIndicator(clientX: number, clientY: number) {
  const kind = draggingKind.value
  const table = dragTable
  if (!kind || !table) return

  const boundaries = dragBoundaries ?? (dragBoundaries = getTableBoundaries(table, kind))
  if (boundaries.length === 0) return

  const coord = kind === 'row' ? clientY : clientX
  let best = boundaries[0]!
  let bestDist = Math.abs(coord - best.pos)
  for (let i = 1; i < boundaries.length; i += 1) {
    const candidate = boundaries[i]!
    const dist = Math.abs(coord - candidate.pos)
    if (dist < bestDist) {
      best = candidate
      bestDist = dist
    }
  }

  dragInsertIndex = best.index
  const tableRect = dragTableRect ?? (dragTableRect = table.getBoundingClientRect())
  if (kind === 'row') {
    dropIndicator.value = {
      kind: 'row',
      left: tableRect.left,
      top: best.pos - 1,
      width: tableRect.width,
      height: 2,
    }
  } else {
    dropIndicator.value = {
      kind: 'col',
      left: best.pos - 1,
      top: tableRect.top,
      width: 2,
      height: tableRect.height,
    }
  }
}

function finishDrag(canceled: boolean) {
  const kind = dragKind
  const table = dragTable
  const from = dragFromIndex
  const insertAt = dragInsertIndex
  const moved = dragMoved

  dragCleanup?.()
  dragCleanup = null
  draggingKind.value = null
  dropIndicator.value = null
  dragKind = null
  dragTable = null
  dragFromIndex = -1
  dragInsertIndex = -1
  dragPointerId = -1
  dragMoved = false
  dragBoundaries = null
  dragTableRect = null

  if (canceled || !kind || !table) return

  if (moved) {
    const changed =
      kind === 'row'
        ? moveTableRow(props.editor, table, from, insertAt)
        : moveTableColumn(props.editor, table, from, insertAt)
    if (changed) {
      const nextIndex = insertAt > from ? insertAt - 1 : insertAt
      if (kind === 'row') rowIndex.value = nextIndex
      else colIndex.value = nextIndex
      void nextTick(() => {
        if (unmounted || !table.isConnected || props.editor.isDestroyed) return
        selectTableSlice(props.editor, table, kind, nextIndex)
        updateHandlePositions()
      })
    }
    return
  }

  openMenu(kind, false)
}

function onDragKeydown(keyEvent: KeyboardEvent) {
  if (keyEvent.key === 'Escape') {
    keyEvent.preventDefault()
    keyEvent.stopPropagation()
    finishDrag(true)
  }
}

function onDragWindowBlur() {
  finishDrag(true)
}

function onHandlePointerDown(kind: HandleKind, event: PointerEvent) {
  if (event.button !== 0 || props.suppressed || !props.editor.isEditable) return
  const table = activeTable.value
  const index = kind === 'col' ? colIndex.value : rowIndex.value
  if (!table || index === null) return

  event.preventDefault()
  event.stopPropagation()
  clearHideTimer()

  const canReorder = canReorderTableSlice(table, kind)
  dragKind = kind
  dragTable = table
  dragFromIndex = index
  dragInsertIndex = index
  dragPointerId = event.pointerId
  dragStartX = event.clientX
  dragStartY = event.clientY
  dragLastX = event.clientX
  dragLastY = event.clientY
  dragMoved = false

  const onMove = (moveEvent: PointerEvent) => {
    if (moveEvent.pointerId !== dragPointerId) return
    dragLastX = moveEvent.clientX
    dragLastY = moveEvent.clientY
    const dist = Math.hypot(moveEvent.clientX - dragStartX, moveEvent.clientY - dragStartY)
    if (!dragMoved && dist >= DRAG_THRESHOLD && canReorder) {
      dragMoved = true
      draggingKind.value = kind
      dragBoundaries = getTableBoundaries(table, kind)
      dragTableRect = table.getBoundingClientRect()
      closeMenu(false)
      selectTableSlice(props.editor, table, kind, index)
      document.body.style.userSelect = 'none'
    }
    if (dragMoved) {
      updateDropIndicator(moveEvent.clientX, moveEvent.clientY)
    }
  }

  const onUp = (upEvent: PointerEvent) => {
    if (upEvent.pointerId !== dragPointerId) return
    finishDrag(false)
  }

  const onCancel = (cancelEvent: PointerEvent) => {
    if (cancelEvent.pointerId !== dragPointerId) return
    finishDrag(true)
  }

  dragCleanup?.()
  const prevUserSelect = document.body.style.userSelect
  dragCleanup = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
    window.removeEventListener('blur', onDragWindowBlur)
    window.removeEventListener('keydown', onDragKeydown, true)
    document.body.style.userSelect = prevUserSelect
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
  window.addEventListener('blur', onDragWindowBlur)
  window.addEventListener('keydown', onDragKeydown, true)
}

function onHandleKeydown(kind: HandleKind, event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
    event.preventDefault()
    event.stopPropagation()
    openMenu(kind, true)
  } else if (event.key === 'Escape' && menuKind.value === kind) {
    event.preventDefault()
    event.stopPropagation()
    closeMenu(true)
  }
}

function onMenuKeydown(event: KeyboardEvent) {
  const menu = menuRef.value
  if (!menu) return
  const items = Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
  if (items.length === 0) return

  const current = items.indexOf(document.activeElement as HTMLButtonElement)
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    // Match ProseKit: Escape closes the menu while keeping the row/column selection.
    closeMenu(true)
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    items[(current + 1) % items.length]!.focus()
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    items[(current - 1 + items.length) % items.length]!.focus()
  } else if (event.key === 'Home') {
    event.preventDefault()
    items[0]!.focus()
  } else if (event.key === 'End') {
    event.preventDefault()
    items[items.length - 1]!.focus()
  } else if (event.key === 'Tab') {
    closeMenu(false)
  }
}

function onEditorPointerMove(event: PointerEvent) {
  if (
    unmounted ||
    props.suppressed ||
    props.editor.isDestroyed ||
    !props.editor.isEditable ||
    menuKind.value ||
    draggingKind.value
  ) {
    return
  }

  const target = event.target instanceof Element ? event.target : null
  const hoveredCell = target?.closest('td, th') ?? null
  if (
    hoveredCell &&
    hoveredCell === lastHoveredCell &&
    activeTable.value &&
    rowCoords.value &&
    colCoords.value
  ) {
    clearHideTimer()
    return
  }
  const hit = findTableCellHit(target, props.editor.view.dom as HTMLElement)
  if (hit) {
    lastHoveredCell = hit.cell
    setActiveCell(hit.table, hit.rowIndex, hit.colIndex)
  } else {
    lastHoveredCell = null
    scheduleHide()
  }
}

function onEditorPointerLeave() {
  if (!menuKind.value && !draggingKind.value && !hoveredHandle.value) {
    scheduleHide()
  }
}

function onHandleEnter() {
  hoveredHandle.value = true
  clearHideTimer()
}

function onHandleLeave() {
  hoveredHandle.value = false
  if (!menuKind.value && !draggingKind.value) {
    scheduleHide()
  }
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!menuKind.value) return
  const target = event.target as Node | null
  if (
    target &&
    (menuRef.value?.contains(target) ||
      colHandleRef.value?.contains(target) ||
      rowHandleRef.value?.contains(target))
  ) {
    return
  }
  closeMenu(false)
}

function onDocumentKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && menuKind.value) {
    event.preventDefault()
    event.stopImmediatePropagation()
    closeMenu(true)
  }
}

function cancelViewportFrame() {
  if (viewportFrame && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(viewportFrame)
  }
  viewportFrame = 0
}

function flushViewportChange() {
  if (unmounted) return
  if (activeTable.value) {
    updateHandlePositions()
    if (menuKind.value) positionMenu(menuKind.value)
  }
  if (draggingKind.value) {
    updateDropIndicator(dragLastX, dragLastY)
  }
}

function onViewportChange() {
  dragBoundaries = null
  dragTableRect = null
  if (viewportFrame) return
  if (typeof requestAnimationFrame !== 'function') {
    flushViewportChange()
    return
  }
  viewportFrame = requestAnimationFrame(() => {
    viewportFrame = 0
    flushViewportChange()
  })
}

function attachViewportListeners() {
  if (viewportListenersAttached || typeof window === 'undefined') return
  viewportListenersAttached = true
  window.addEventListener('resize', onViewportChange, { passive: true })
  window.addEventListener('scroll', onViewportChange, { capture: true, passive: true })
}

function detachViewportListeners() {
  cancelViewportFrame()
  if (!viewportListenersAttached || typeof window === 'undefined') return
  viewportListenersAttached = false
  window.removeEventListener('resize', onViewportChange)
  window.removeEventListener('scroll', onViewportChange, true)
}

watch(
  () => activeTable.value !== null || draggingKind.value !== null,
  (active) => {
    if (active) attachViewportListeners()
    else detachViewportListeners()
  },
)

function onEditorTransaction({ transaction }: EditorEvents['transaction']) {
  if (unmounted) return
  if (transaction.docChanged) {
    lastHoveredCell = null
  }
  if (menuKind.value !== null) {
    revision.value += 1
  }
  if (activeTable.value && !activeTable.value.isConnected) {
    closeMenu(false)
    hideHandles()
    return
  }
  if (!menuKind.value) {
    syncFromSelection()
  } else {
    updateHandlePositions()
  }
}

watch(
  () => props.suppressed,
  (suppressed) => {
    if (suppressed) {
      finishDrag(true)
      closeMenu(false)
      hideHandles()
    }
  },
)

onMounted(() => {
  syncTheme()
  const dom = props.editor.view.dom as HTMLElement
  dom.addEventListener('pointermove', onEditorPointerMove)
  dom.addEventListener('pointerleave', onEditorPointerLeave)
  props.editor.on('transaction', onEditorTransaction)
  props.editor.on('selectionUpdate', syncFromSelection)
  document.addEventListener('pointerdown', onDocumentPointerDown)
  window.addEventListener('keydown', onDocumentKeydown, true)
})

onBeforeUnmount(() => {
  unmounted = true
  clearHideTimer()
  dragCleanup?.()
  if (!props.editor.isDestroyed) {
    const dom = props.editor.view.dom as HTMLElement
    dom.removeEventListener('pointermove', onEditorPointerMove)
    dom.removeEventListener('pointerleave', onEditorPointerLeave)
  }
  props.editor.off('transaction', onEditorTransaction)
  props.editor.off('selectionUpdate', syncFromSelection)
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  window.removeEventListener('keydown', onDocumentKeydown, true)
  detachViewportListeners()
})
</script>

<template>
  <Teleport to="body">
    <div
      v-if="!suppressed && (colCoords || rowCoords || dropIndicator || menuKind)"
      class="w-tiptap-editor__table-handles"
      :data-theme="scopedTheme"
    >
      <button
        v-if="colCoords"
        ref="colHandleRef"
        type="button"
        class="w-tiptap-editor__table-handle w-tiptap-editor__table-handle--col"
        :class="{ 'is-open': menuKind === 'col', 'is-dragging': draggingKind === 'col' }"
        data-handle-kind="col"
        :style="{
          transform: `translate(${colCoords.x}px, ${colCoords.y}px) translate(-50%, -50%)`,
        }"
        :aria-label="labels.tableColumnHandle ?? '列操作'"
        aria-haspopup="menu"
        :aria-expanded="menuKind === 'col'"
        @pointerenter="onHandleEnter"
        @pointerleave="onHandleLeave"
        @pointerdown="onHandlePointerDown('col', $event)"
        @keydown="onHandleKeydown('col', $event)"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="5" cy="9" r="1" />
          <circle cx="12" cy="9" r="1" />
          <circle cx="19" cy="9" r="1" />
          <circle cx="5" cy="15" r="1" />
          <circle cx="12" cy="15" r="1" />
          <circle cx="19" cy="15" r="1" />
        </svg>
      </button>

      <button
        v-if="rowCoords"
        ref="rowHandleRef"
        type="button"
        class="w-tiptap-editor__table-handle w-tiptap-editor__table-handle--row"
        :class="{ 'is-open': menuKind === 'row', 'is-dragging': draggingKind === 'row' }"
        data-handle-kind="row"
        :style="{
          transform: `translate(${rowCoords.x}px, ${rowCoords.y}px) translate(-50%, -50%)`,
        }"
        :aria-label="labels.tableRowHandle ?? '行操作'"
        aria-haspopup="menu"
        :aria-expanded="menuKind === 'row'"
        @pointerenter="onHandleEnter"
        @pointerleave="onHandleLeave"
        @pointerdown="onHandlePointerDown('row', $event)"
        @keydown="onHandleKeydown('row', $event)"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="9" cy="5" r="1" />
          <circle cx="15" cy="5" r="1" />
          <circle cx="9" cy="12" r="1" />
          <circle cx="15" cy="12" r="1" />
          <circle cx="9" cy="19" r="1" />
          <circle cx="15" cy="19" r="1" />
        </svg>
      </button>

      <div
        v-if="dropIndicator"
        class="w-tiptap-editor__table-drop-indicator"
        :data-direction="dropIndicator.kind"
        :style="{
          left: `${dropIndicator.left}px`,
          top: `${dropIndicator.top}px`,
          width: `${dropIndicator.width}px`,
          height: `${dropIndicator.height}px`,
        }"
        aria-hidden="true"
      />

      <div
        v-if="menuKind"
        ref="menuRef"
        class="w-tiptap-editor__table-menu"
        role="menu"
        :aria-label="
          menuKind === 'col'
            ? (labels.tableColumnHandle ?? '列操作')
            : (labels.tableRowHandle ?? '行操作')
        "
        :style="{ left: `${menuPos.x}px`, top: `${menuPos.y}px` }"
        @pointerenter="onHandleEnter"
        @pointerleave="onHandleLeave"
        @keydown="onMenuKeydown"
        @mousedown.prevent
      >
        <button
          v-for="item in menuItems"
          :key="item.id"
          type="button"
          role="menuitem"
          class="w-tiptap-editor__table-menu-item"
          :class="{ 'is-danger': item.danger }"
          :data-action-id="item.id"
          :disabled="item.disabled"
          @click="item.action"
        >
          <span>{{ item.label }}</span>
          <span v-if="item.shortcut" class="w-tiptap-editor__table-menu-shortcut">
            {{ item.shortcut }}
          </span>
        </button>
      </div>
    </div>
  </Teleport>
</template>
