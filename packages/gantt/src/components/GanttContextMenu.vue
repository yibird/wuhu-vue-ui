<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { GanttContextMenuState } from '../composables/useGanttContextMenu'
import type { GanttContextMenuItem, GanttContextMenuSlotProps } from '../types'

defineProps<{
  state: GanttContextMenuState | null
  items: GanttContextMenuItem[]
  registerMenuRef: (el: Element | ComponentPublicInstance | null) => void
}>()

const emit = defineEmits<{
  select: [item: GanttContextMenuItem]
  close: []
  keydown: [event: KeyboardEvent]
}>()

defineSlots<{
  'context-menu'?: (props: GanttContextMenuSlotProps) => unknown
}>()
</script>

<template>
  <!-- Teleported so an ancestor `transform` cannot clip the fixed menu. -->
  <Teleport to="body">
    <Transition name="w-gantt-context-menu">
      <div
        v-if="state"
        :ref="registerMenuRef"
        class="w-gantt__context-menu"
        role="menu"
        :aria-label="state.row.task.name"
        :style="{ left: `${state.x}px`, top: `${state.y}px` }"
        @keydown="emit('keydown', $event)"
        @contextmenu.prevent
      >
        <slot
          name="context-menu"
          :task="state.row.task"
          :row="state.row"
          :close="() => emit('close')"
          :select="(item: GanttContextMenuItem) => emit('select', item)"
        >
          <template v-for="item in items" :key="item.key">
            <div v-if="item.divider" class="w-gantt__context-menu-divider" role="separator" />
            <button
              v-else
              type="button"
              class="w-gantt__context-menu-item"
              :class="{ 'is-danger': item.danger }"
              role="menuitem"
              :disabled="item.disabled"
              @click="emit('select', item)"
            >
              <span class="w-gantt__context-menu-label">{{ item.label }}</span>
              <span v-if="item.shortcut" class="w-gantt__context-menu-shortcut">
                {{ item.shortcut }}
              </span>
            </button>
          </template>
        </slot>
      </div>
    </Transition>
  </Teleport>
</template>
