<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { BubbleMenu } from '@tiptap/vue-3/menus'
import { vTooltip } from '@wuhu-vue-ui/tooltip'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ToolbarIcon from './ToolbarIcon.vue'
import { resolveScopedTheme } from './floating'
import type { ToolbarIconName } from './icons'
import type { TiptapEditorLabels } from './types'

const props = defineProps<{
  editor: Editor
  labels: TiptapEditorLabels
  suppressed?: boolean
}>()

const revision = ref(0)
const scopedTheme = ref<'dark' | 'light' | undefined>(undefined)
let refreshScheduled = false
let unmounted = false

function syncTheme() {
  if (props.editor.isDestroyed) return
  scopedTheme.value = resolveScopedTheme(props.editor.view.dom)
}

function refresh() {
  if (
    unmounted ||
    props.suppressed ||
    props.editor.isDestroyed ||
    !props.editor.isEditable ||
    !props.editor.isActive('table')
  ) {
    return
  }
  if (refreshScheduled) return
  refreshScheduled = true
  queueMicrotask(() => {
    refreshScheduled = false
    if (unmounted || props.editor.isDestroyed) return
    syncTheme()
    if (!props.suppressed && props.editor.isActive('table')) {
      revision.value += 1
    }
  })
}

onMounted(() => {
  syncTheme()
  props.editor.on('transaction', refresh)
  props.editor.on('selectionUpdate', refresh)
  props.editor.on('update', refresh)
})

onBeforeUnmount(() => {
  unmounted = true
  props.editor.off('transaction', refresh)
  props.editor.off('selectionUpdate', refresh)
  props.editor.off('update', refresh)
})

interface TableAction {
  id: string
  label: string
  icon: ToolbarIconName
  danger?: boolean
  disabled?: boolean
  action: () => void
}

const actionGroups = computed<TableAction[][]>(() => {
  void revision.value
  const editor = props.editor
  if (props.suppressed || !editor.isEditable || !editor.isActive('table')) return []

  return [
    [
      {
        id: 'add-row-before',
        label: props.labels.addRowBefore,
        icon: 'row-before',
        disabled: !editor.can().addRowBefore(),
        action: () => editor.chain().focus().addRowBefore().run(),
      },
      {
        id: 'add-row-after',
        label: props.labels.addRowAfter,
        icon: 'row-after',
        disabled: !editor.can().addRowAfter(),
        action: () => editor.chain().focus().addRowAfter().run(),
      },
      {
        id: 'delete-row',
        label: props.labels.deleteRow,
        icon: 'row-delete',
        danger: true,
        disabled: !editor.can().deleteRow(),
        action: () => editor.chain().focus().deleteRow().run(),
      },
    ],
    [
      {
        id: 'add-column-before',
        label: props.labels.addColumnBefore,
        icon: 'col-before',
        disabled: !editor.can().addColumnBefore(),
        action: () => editor.chain().focus().addColumnBefore().run(),
      },
      {
        id: 'add-column-after',
        label: props.labels.addColumnAfter,
        icon: 'col-after',
        disabled: !editor.can().addColumnAfter(),
        action: () => editor.chain().focus().addColumnAfter().run(),
      },
      {
        id: 'delete-column',
        label: props.labels.deleteColumn,
        icon: 'col-delete',
        danger: true,
        disabled: !editor.can().deleteColumn(),
        action: () => editor.chain().focus().deleteColumn().run(),
      },
    ],
    [
      {
        id: 'merge-cells',
        label: props.labels.mergeCells,
        icon: 'merge-cells',
        disabled: !editor.can().mergeCells(),
        action: () => editor.chain().focus().mergeCells().run(),
      },
      {
        id: 'split-cell',
        label: props.labels.splitCell,
        icon: 'split-cell',
        disabled: !editor.can().splitCell(),
        action: () => editor.chain().focus().splitCell().run(),
      },
      {
        id: 'toggle-header-row',
        label: props.labels.toggleHeaderRow,
        icon: 'header-row',
        action: () => editor.chain().focus().toggleHeaderRow().run(),
      },
      {
        id: 'toggle-header-column',
        label: props.labels.toggleHeaderColumn,
        icon: 'header-col',
        action: () => editor.chain().focus().toggleHeaderColumn().run(),
      },
    ],
    [
      {
        id: 'delete-table',
        label: props.labels.deleteTable,
        icon: 'trash',
        danger: true,
        disabled: !editor.can().deleteTable(),
        action: () => editor.chain().focus().deleteTable().run(),
      },
    ],
  ]
})

function shouldShow() {
  syncTheme()
  return !props.suppressed && props.editor.isEditable && props.editor.isActive('table')
}

function appendToBody(): HTMLElement {
  return document.body
}

const bubbleOptions = {
  placement: 'top-start' as const,
  offset: 8,
  flip: { fallbackPlacements: ['bottom-start' as const] },
  shift: { padding: 8 },
  scrollTarget: props.editor.isDestroyed ? undefined : (props.editor.view.dom as HTMLElement),
}
</script>

<template>
  <BubbleMenu
    class="w-tiptap-editor__table-menu-wrapper"
    :editor="editor"
    :should-show="shouldShow"
    :append-to="appendToBody"
    :options="bubbleOptions"
  >
    <div
      v-show="!suppressed"
      class="w-tiptap-editor__table-menu"
      :data-w-theme="scopedTheme"
      role="toolbar"
      :aria-label="labels.table"
    >
      <div
        v-for="(group, groupIndex) in actionGroups"
        :key="groupIndex"
        class="w-tiptap-editor__table-menu-group"
      >
        <button
          v-for="action in group"
          :key="action.id"
          type="button"
          class="w-tiptap-editor__table-menu-item"
          :class="{ 'is-danger': action.danger }"
          :aria-label="action.label"
          v-tooltip="suppressed ? '' : action.label"
          :disabled="action.disabled"
          @click="action.action"
        >
          <ToolbarIcon :name="action.icon" />
        </button>
      </div>
    </div>
  </BubbleMenu>
</template>
