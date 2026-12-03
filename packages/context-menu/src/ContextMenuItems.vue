<script setup lang="ts">
import { computed, type ComponentPublicInstance, type VNode } from 'vue'
import type {
  ContextMenuActionItem,
  ContextMenuClasses,
  ContextMenuItem,
  ContextMenuKey,
  ContextMenuStyles,
} from './types'
import { getEnabledItems, hasSubmenu } from './useContextMenuTree'

/** Renders a pre-built virtual node inside the item layout. */
const VNodeContent = (nodeProps: { node: VNode }) => nodeProps.node

const props = defineProps<{
  items: ContextMenuItem[]
  level: number
  activeIndex: number | null
  openSubmenuKey: ContextMenuKey | null
  getItemId: (level: number, item: ContextMenuActionItem) => string
  registerItemRef: (
    level: number,
    key: ContextMenuKey,
    el: Element | ComponentPublicInstance | null,
  ) => void
  classes?: ContextMenuClasses
  styles?: ContextMenuStyles
}>()

const emit = defineEmits<{
  itemEnter: [level: number, item: ContextMenuActionItem, el?: HTMLElement]
  itemSelect: [level: number, item: ContextMenuActionItem, el?: HTMLElement]
}>()

const enabledIndexByKey = computed(() => {
  const map = new Map<ContextMenuKey, number>()
  const enabled = getEnabledItems(props.items)
  for (let index = 0; index < enabled.length; index += 1) {
    map.set(enabled[index]!.key, index)
  }
  return map
})

function enabledIndex(item: ContextMenuActionItem): number {
  return enabledIndexByKey.value.get(item.key) ?? -1
}

function isExpanded(item: ContextMenuActionItem): boolean {
  return hasSubmenu(item) && props.openSubmenuKey === item.key
}

function onPointerEnter(item: ContextMenuActionItem, event: MouseEvent) {
  emit(
    'itemEnter',
    props.level,
    item,
    event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined,
  )
}

function onClick(item: ContextMenuActionItem, event: MouseEvent) {
  emit(
    'itemSelect',
    props.level,
    item,
    event.currentTarget instanceof HTMLElement ? event.currentTarget : undefined,
  )
}
</script>

<template>
  <template v-for="(item, index) in items" :key="item.key ?? `${item.type}-${index}`">
    <div
      v-if="item.type === 'header'"
      class="w-context-menu__group-label"
      :class="classes?.groupLabel"
      :style="styles?.groupLabel"
      role="presentation"
    >
      {{ item.label }}
    </div>

    <div
      v-else-if="item.type === 'separator'"
      class="w-context-menu__separator"
      :class="classes?.separator"
      :style="styles?.separator"
      role="separator"
      aria-orientation="horizontal"
    />

    <button
      v-else
      :id="getItemId(level, item)"
      :ref="(el) => registerItemRef(level, item.key, el)"
      type="button"
      class="w-context-menu__item"
      :class="[
        classes?.item,
        {
          'is-active': enabledIndex(item) === activeIndex,
          'is-expanded': isExpanded(item),
          'is-submenu': hasSubmenu(item),
          'is-disabled': item.disabled,
          'is-danger': item.danger,
        },
      ]"
      :style="styles?.item"
      role="menuitem"
      tabindex="-1"
      :disabled="item.disabled"
      :aria-haspopup="hasSubmenu(item) ? 'menu' : undefined"
      :aria-expanded="hasSubmenu(item) ? isExpanded(item) : undefined"
      @mousedown.prevent
      @pointerenter="onPointerEnter(item, $event)"
      @click.stop="onClick(item, $event)"
    >
      <span
        v-if="item.icon"
        class="w-context-menu__item-icon"
        :class="classes?.icon"
        :style="styles?.icon"
        aria-hidden="true"
      >
        <VNodeContent :node="item.icon" />
      </span>

      <span class="w-context-menu__item-label" :class="classes?.label" :style="styles?.label">
        {{ item.label }}
      </span>

      <span
        v-if="item.suffix"
        class="w-context-menu__item-suffix"
        :class="classes?.suffix"
        :style="styles?.suffix"
      >
        <VNodeContent :node="item.suffix" />
      </span>

      <span
        v-if="hasSubmenu(item)"
        class="w-context-menu__item-arrow"
        :class="classes?.arrow"
        :style="styles?.arrow"
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" fill="none">
          <path
            d="m6 4 4 4-4 4"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </span>
    </button>
  </template>
</template>
