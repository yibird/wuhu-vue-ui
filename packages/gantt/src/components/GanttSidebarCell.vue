<script setup lang="ts">
import type { GanttRow, GanttSidebarSlotProps } from '../types'

defineProps<{
  row: GanttRow
  sidebarWidth: number
  expandLabel: string
  collapseLabel: string
}>()

const emit = defineEmits<{
  click: [row: GanttRow, event: MouseEvent]
  contextmenu: [row: GanttRow, event: MouseEvent]
  toggle: [row: GanttRow]
}>()

defineSlots<{
  sidebar?: (props: GanttSidebarSlotProps) => unknown
}>()
</script>

<template>
  <div
    class="w-gantt__sidebar"
    :style="{ width: `${sidebarWidth}px` }"
    role="rowheader"
    :aria-colindex="1"
    tabindex="-1"
    @click="emit('click', row, $event)"
    @contextmenu="emit('contextmenu', row, $event)"
  >
    <div class="w-gantt__sidebar-inner" :style="{ paddingLeft: `${12 + row.depth * 18}px` }">
      <button
        v-if="row.hasChildren"
        type="button"
        class="w-gantt__toggle"
        :aria-label="row.expanded ? collapseLabel : expandLabel"
        :aria-expanded="row.expanded"
        @click.stop="emit('toggle', row)"
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          :class="{ 'is-collapsed': !row.expanded }"
        >
          <path
            d="m4.5 6.5 3.5 3 3.5-3"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <span
        v-else
        class="w-gantt__leaf-dot"
        :style="{ background: row.color }"
        aria-hidden="true"
      />

      <slot
        name="sidebar"
        :task="row.task"
        :row="row"
        :depth="row.depth"
        :expanded="row.expanded"
        :toggle="() => emit('toggle', row)"
      >
        <span class="w-gantt__task-name">{{ row.task.name }}</span>
        <span v-if="row.hasChildren" class="w-gantt__task-count">
          {{ row.task.children?.length ?? 0 }}
        </span>
        <span v-if="row.task.assignee" class="w-gantt__avatar" :title="row.task.assignee">
          {{ row.task.assignee.slice(0, 1) }}
        </span>
      </slot>
    </div>
  </div>
</template>
