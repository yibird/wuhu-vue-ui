<script setup lang="ts">
import { computed, inject, onBeforeUnmount, watch } from 'vue'
import { ORG_TREE_CONTEXT_KEY } from './context'
import type { OrgTreeExpandSlotProps, OrgTreeNode, OrgTreeNodeSlotProps } from './types'
import { nodeChildren, nodeKey, nodeLabel } from './utils'

const props = defineProps<{
  node: OrgTreeNode
  depth: number
}>()

defineSlots<{
  node?: (props: OrgTreeNodeSlotProps) => unknown
  expand?: (props: OrgTreeExpandSlotProps) => unknown
}>()

const ctx = inject(ORG_TREE_CONTEXT_KEY)!

const key = computed(() => nodeKey(props.node, ctx.keys.value))
const label = computed(() => nodeLabel(props.node, ctx.keys.value))
const children = computed(() => {
  const duplicates = ctx.duplicateNodes.value
  return nodeChildren(props.node, ctx.keys.value).filter((child) => !duplicates.has(child))
})
const hasChildren = computed(() => children.value.length > 0)
const expanded = computed(() => !ctx.collapsable.value || ctx.expandedKeys.value.has(key.value))
const selected = computed(() => ctx.selectedKey.value === key.value)
const isDisabled = computed(() => ctx.disabled.value || Boolean(props.node.disabled))
const isFocused = computed(() => !isDisabled.value && ctx.focusKey.value === key.value)

const isDragging = computed(() => ctx.draggingKey.value === key.value)
const isDropTarget = computed(() => ctx.dropKey.value === key.value)

const nodeClasses = computed(() => ({
  'is-leaf': !hasChildren.value,
  'is-expanded': expanded.value,
  'is-selected': selected.value,
  'is-disabled': isDisabled.value,
  'is-dragging': isDragging.value,
  'is-drop-target': isDropTarget.value,
}))

const toggleLabel = computed(() =>
  expanded.value ? ctx.collapseLabel.value : ctx.expandLabel.value,
)

let registeredKey: string | null = null
let cardElement: HTMLElement | null = null

function syncCardRef(nextKey: string, nextEl: HTMLElement | null) {
  if (registeredKey && (registeredKey !== nextKey || !nextEl)) {
    ctx.registerCard(registeredKey, null)
    registeredKey = null
  }
  cardElement = nextEl
  if (nextEl) {
    ctx.registerCard(nextKey, nextEl)
    registeredKey = nextKey
  }
}

function setCardRef(el: unknown) {
  syncCardRef(key.value, el instanceof HTMLElement ? el : null)
}

watch(key, (nextKey) => {
  if (cardElement) syncCardRef(nextKey, cardElement)
})

onBeforeUnmount(() => {
  syncCardRef(key.value, null)
})

function toggle() {
  ctx.onToggle(props.node)
}
</script>

<template>
  <div
    class="w-org-tree__node"
    :class="[nodeClasses, ctx.classes.value?.node]"
    :style="ctx.styles.value?.node"
    :data-org-key="key"
    role="none"
  >
    <div class="w-org-tree__node-head" role="none">
      <div
        :ref="setCardRef"
        class="w-org-tree__node-card"
        :class="[ctx.classes.value?.card, { 'is-selected': selected, 'is-disabled': isDisabled }]"
        :style="ctx.styles.value?.card"
        role="treeitem"
        :aria-level="depth + 1"
        :aria-expanded="hasChildren ? expanded : undefined"
        :aria-selected="selected"
        :aria-disabled="isDisabled ? 'true' : undefined"
        :data-org-key="key"
        :tabindex="isFocused ? 0 : -1"
      >
        <span
          class="w-org-tree__label"
          :class="ctx.classes.value?.label"
          :style="ctx.styles.value?.label"
        >
          <slot name="node" :node="node" :depth="depth" :expanded="expanded" :toggle="toggle">
            {{ label }}
          </slot>
        </span>
      </div>

      <!--
        Pointer-only affordance: not in the tab order and hidden from AT.
        The treeitem already exposes aria-expanded and keyboard toggling.
      -->
      <span v-if="hasChildren" class="w-org-tree__toggle-wrap">
        <slot
          name="expand"
          :node="node"
          :expanded="expanded"
          :has-children="hasChildren"
          :toggle="toggle"
        >
          <button
            v-if="ctx.collapsable.value"
            type="button"
            class="w-org-tree__toggle"
            :class="ctx.classes.value?.toggle"
            :style="ctx.styles.value?.toggle"
            tabindex="-1"
            aria-hidden="true"
            :aria-label="toggleLabel"
            :aria-expanded="expanded"
            @pointerdown.stop
            @click.stop="toggle"
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 8h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              <path
                class="w-org-tree__toggle-vertical"
                d="M8 3.5v9"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </slot>
      </span>
    </div>

    <div
      v-if="hasChildren && expanded"
      class="w-org-tree__children"
      :class="ctx.classes.value?.children"
      :style="ctx.styles.value?.children"
      role="group"
    >
      <OrgTreeNode
        v-for="child in children"
        :key="nodeKey(child, ctx.keys.value)"
        :node="child"
        :depth="depth + 1"
      >
        <template v-if="$slots.node" #node="scope">
          <slot name="node" v-bind="scope" />
        </template>
        <template v-if="$slots.expand" #expand="scope">
          <slot name="expand" v-bind="scope" />
        </template>
      </OrgTreeNode>
    </div>
  </div>
</template>
