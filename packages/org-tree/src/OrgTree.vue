<script setup lang="ts">
import { toCssUnit } from '@wuhu-vue-ui/core'
import { Empty } from '@wuhu-vue-ui/empty'
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  type CSSProperties,
} from 'vue'
import OrgTreeNodeComponent from './OrgTreeNode.vue'
import OrgTreeContextMenu from './components/OrgTreeContextMenu.vue'
import { useOrgTreeContextMenu } from './composables/useOrgTreeContextMenu'
import { useOrgTreeIndex } from './composables/useOrgTreeIndex'
import { useOrgTreeInteraction } from './composables/useOrgTreeInteraction'
import { useOrgTreeViewport } from './composables/useOrgTreeViewport'
import { ORG_TREE_CONTEXT_KEY } from './context'
import type {
  OrgTreeDragEndEvent,
  OrgTreeDragPosition,
  OrgTreeExpandSlotProps,
  OrgTreeId,
  OrgTreeNode,
  OrgTreeNodeSlotProps,
  OrgTreeProps,
  OrgTreeReparentEvent,
  OrgTreeZoomEvent,
} from './types'
import { nodeKey } from './utils'

const props = withDefaults(defineProps<OrgTreeProps>(), {
  keys: () => ({}),
  horizontal: false,
  collapsable: true,
  defaultExpandLevel: 2,
  defaultExpandKeys: () => [],
  draggable: true,
  scalable: true,
  wheelZoom: 'always',
  nodeDraggable: false,
  dropOnEmpty: true,
  mutateData: true,
  disabled: false,
  ariaLabel: '组织架构图',
  expandLabel: '展开',
  collapseLabel: '收起',
  onlyOneNode: false,
  center: false,
  defaultScale: 1,
  minScale: 0.3,
  maxScale: 3,
  defaultOffset: () => ({}),
  contextMenu: () => [
    { label: '编辑节点', command: 'edit' },
    { label: '新增子节点', command: 'add' },
    { label: '删除节点', command: 'delete' },
  ],
  teleportTo: 'body',
  emptyText: '暂无数据',
  minHeight: 400,
})

const emit = defineEmits<{
  'update:expandKeys': [keys: OrgTreeId[]]
  'update:selectedKey': [key: OrgTreeId | null]
  'node-click': [node: OrgTreeNode, event: MouseEvent]
  'node-dblclick': [node: OrgTreeNode, event: MouseEvent]
  'node-contextmenu': [node: OrgTreeNode, event: MouseEvent]
  expand: [node: OrgTreeNode, expanded: boolean]
  'expand-all': [expanded: boolean]
  'node-drag-start': [node: OrgTreeNode]
  'node-drag': [node: OrgTreeNode, position: OrgTreeDragPosition]
  'node-drag-end': [event: OrgTreeDragEndEvent]
  'node-reparent': [event: OrgTreeReparentEvent]
  'menu-click': [command: string, node: OrgTreeNode]
  pan: [translate: { x: number; y: number }]
  zoom: [event: OrgTreeZoomEvent]
}>()

defineSlots<{
  default?: (props: OrgTreeNodeSlotProps) => unknown
  node?: (props: OrgTreeNodeSlotProps) => unknown
  expand?: (props: OrgTreeExpandSlotProps) => unknown
  empty?: () => unknown
}>()

const viewportRef = ref<HTMLElement>()
const canvasRef = ref<HTMLElement>()
const unmounted = ref(false)

const index = useOrgTreeIndex({
  props,
  emitExpandKeys: (next) => emit('update:expandKeys', next),
  emitSelectedKey: (next) => emit('update:selectedKey', next),
  emitExpand: (node, expanded) => emit('expand', node, expanded),
  emitExpandAll: (expanded) => emit('expand-all', expanded),
})

const viewport = useOrgTreeViewport(props, viewportRef, canvasRef, index, (event) =>
  emit('zoom', event),
)

let closeMenuBridge: (restoreFocus?: boolean) => void = () => {}

const interaction = useOrgTreeInteraction(
  props,
  viewportRef,
  unmounted,
  index,
  viewport,
  (restoreFocus) => closeMenuBridge(restoreFocus),
  emit,
)

const contextMenu = useOrgTreeContextMenu(
  props,
  unmounted,
  index,
  interaction.entryFromElement,
  interaction.focusEntry,
  emit,
)

closeMenuBridge = contextMenu.closeMenu

provide(ORG_TREE_CONTEXT_KEY, {
  keys: index.keys,
  expandedKeys: index.expandKeysSet,
  selectedKey: index.selectedKeyString,
  focusKey: index.tabStopKey,
  collapsable: computed(() => props.collapsable),
  disabled: computed(() => props.disabled),
  expandLabel: computed(() => props.expandLabel),
  collapseLabel: computed(() => props.collapseLabel),
  draggingKey: interaction.draggingKey,
  dropKey: interaction.dropKey,
  duplicateNodes: computed(() => index.indexState.value.duplicates),
  classes: computed(() => props.classes),
  styles: computed(() => props.styles),
  onToggle: index.toggleNode,
  registerCard: index.registerCard,
})

const rootStyle = computed<CSSProperties>(() => ({
  minHeight: toCssUnit(props.minHeight),
}))

const rootClasses = computed(() => ({
  'is-horizontal': props.horizontal,
  'is-disabled': props.disabled,
  'is-panning': interaction.isPanning.value,
  'is-node-draggable': props.nodeDraggable,
  'is-node-dragging': interaction.draggingKey.value !== null,
  'is-empty': index.visibleRootNodes.value.length === 0,
}))

onMounted(() => {
  if (props.center) nextTick(() => viewport.center())
})

onBeforeUnmount(() => {
  unmounted.value = true
  interaction.cleanup()
  contextMenu.closeMenu()
})

defineExpose({
  scale: viewport.scale,
  translate: viewport.translate,
  zoomIn: viewport.zoomIn,
  zoomOut: viewport.zoomOut,
  resetView: viewport.resetView,
  fit: viewport.fit,
  center: viewport.center,
  expandAll: index.expandAll,
  collapseAll: index.collapseAll,
  scrollToNode: viewport.scrollToNode,
  getNode: index.getNode,
})
</script>

<template>
  <div class="w-org-tree" :class="[rootClasses, classes?.root]" :style="[rootStyle, styles?.root]">
    <div
      ref="viewportRef"
      class="w-org-tree__viewport"
      :class="classes?.viewport"
      :style="styles?.viewport"
      @pointerdown="interaction.handlePointerDown"
      @wheel="viewport.handleWheel"
      @click="interaction.handleClick"
      @dblclick="interaction.handleDoubleClick"
      @contextmenu="contextMenu.handleContextMenu"
      @keydown="interaction.handleKeydown"
      @focusin="interaction.handleFocusIn"
      @dragstart.prevent
    >
      <div
        ref="canvasRef"
        class="w-org-tree__canvas"
        :class="classes?.canvas"
        :style="[viewport.canvasStyle.value, styles?.canvas]"
      >
        <div
          v-if="index.visibleRootNodes.value.length > 0"
          class="w-org-tree__roots"
          role="tree"
          :aria-label="ariaLabel"
        >
          <OrgTreeNodeComponent
            v-for="node in index.visibleRootNodes.value"
            :key="nodeKey(node, index.keys.value)"
            :node="node"
            :depth="0"
          >
            <template v-if="$slots.node" #node="scope">
              <slot name="node" v-bind="scope" />
            </template>
            <template v-else-if="$slots.default" #node="scope">
              <slot name="default" v-bind="scope" />
            </template>
            <template v-if="$slots.expand" #expand="scope">
              <slot name="expand" v-bind="scope" />
            </template>
          </OrgTreeNodeComponent>
        </div>
      </div>

      <div
        v-if="index.visibleRootNodes.value.length === 0"
        class="w-org-tree__empty"
        :class="classes?.empty"
        :style="styles?.empty"
      >
        <slot name="empty">
          <Empty size="sm" :title="emptyText" />
        </slot>
      </div>
    </div>

    <OrgTreeContextMenu
      :visible="contextMenu.menu.value.visible"
      :items="contextMenu.menuItems.value"
      :menu-style="contextMenu.menuStyle.value"
      :teleport-to="props.teleportTo ?? 'body'"
      :classes="classes"
      :styles="styles"
      :set-menu-ref="(el) => (contextMenu.menuRef.value = el)"
      @select="contextMenu.handleMenuItem"
      @keydown="contextMenu.handleMenuKeydown"
    />
  </div>
</template>
