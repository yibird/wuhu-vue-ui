<script setup lang="ts">
import type { CSSProperties } from 'vue'
import type { OrgTreeClasses, OrgTreeMenuItem, OrgTreeStyles } from '../types'

const props = withDefaults(
  defineProps<{
    visible: boolean
    items: OrgTreeMenuItem[]
    menuStyle: CSSProperties
    teleportTo?: string | HTMLElement | false
    classes?: OrgTreeClasses
    styles?: OrgTreeStyles
    setMenuRef: (el: HTMLElement | null) => void
  }>(),
  {
    teleportTo: 'body',
  },
)

const emit = defineEmits<{
  select: [item: OrgTreeMenuItem]
  keydown: [event: KeyboardEvent]
}>()

function handleMenuRef(el: unknown) {
  props.setMenuRef(el instanceof HTMLElement ? el : null)
}
</script>

<template>
  <Teleport
    v-if="visible"
    :to="props.teleportTo === false ? 'body' : props.teleportTo || 'body'"
    :disabled="props.teleportTo === false"
  >
    <div
      :ref="handleMenuRef"
      class="w-org-tree__menu"
      :class="classes?.menu"
      role="menu"
      :style="[menuStyle, styles?.menu]"
      data-org-no-drag
      @pointerdown.stop
      @click.stop
      @contextmenu.prevent
      @keydown="emit('keydown', $event)"
    >
      <button
        v-for="item in items"
        :key="item.command"
        type="button"
        class="w-org-tree__menu-item"
        :class="classes?.menuItem"
        :style="styles?.menuItem"
        role="menuitem"
        :disabled="item.disabled"
        @click="emit('select', item)"
      >
        {{ item.label }}
      </button>
    </div>
  </Teleport>
</template>
