<script setup lang="ts">
import type { CSSProperties } from 'vue'
import type { GanttMilestoneSlotProps, GanttRow, GanttTaskSlotProps } from '../types'
import type { RowView } from '../utils/layout'

defineProps<{
  view: RowView
  barStyle: CSSProperties
  start: Date
  end: Date
  selected: boolean
  dragging: boolean
  canMove: boolean
  canResize: boolean
  showProgress: boolean
  isTabStop: boolean
  barLabel: string
  keyShortcuts?: string
}>()

const emit = defineEmits<{
  focus: [row: GanttRow]
  pointerdown: [event: PointerEvent, row: GanttRow]
  click: [row: GanttRow, event: MouseEvent]
  dblclick: [row: GanttRow, event: MouseEvent]
  contextmenu: [row: GanttRow, event: MouseEvent]
  keydown: [event: KeyboardEvent, row: GanttRow]
}>()

defineSlots<{
  task?: (props: GanttTaskSlotProps) => unknown
  milestone?: (props: GanttMilestoneSlotProps) => unknown
}>()
</script>

<template>
  <div
    class="w-gantt__bar"
    :class="{
      'is-milestone': view.layout.isMilestone,
      'is-group': view.layout.isGroup,
      'is-group-progress': view.layout.isGroup && showProgress,
      'has-progress': showProgress && view.row.progress > 0,
      'is-complete': showProgress && view.row.progress >= 100,
      'is-compact': view.layout.width < 92,
      'is-dragging': dragging,
      'is-draggable': canMove,
      'is-disabled': view.row.task.disabled,
    }"
    :style="barStyle"
    role="gridcell"
    :aria-colindex="2"
    :tabindex="isTabStop ? 0 : -1"
    :data-row-key="view.row.key"
    :aria-label="barLabel"
    :aria-selected="selected"
    :aria-keyshortcuts="keyShortcuts"
    @focus="emit('focus', view.row)"
    @pointerdown="emit('pointerdown', $event, view.row)"
    @click.stop="emit('click', view.row, $event)"
    @dblclick.stop="emit('dblclick', view.row, $event)"
    @contextmenu.stop="emit('contextmenu', view.row, $event)"
    @keydown="emit('keydown', $event, view.row)"
  >
    <template v-if="view.layout.isMilestone">
      <slot
        name="milestone"
        :task="view.row.task"
        :row="view.row"
        :start="start"
        :end="end"
        :color="view.row.color"
        :dragging="dragging"
      >
        <span class="w-gantt__milestone-diamond" aria-hidden="true" />
      </slot>
      <span class="w-gantt__milestone-label">
        <slot
          name="task"
          :task="view.row.task"
          :row="view.row"
          :start="start"
          :end="end"
          :progress="view.row.progress"
          :color="view.row.color"
          :dragging="dragging"
        >
          {{ view.row.task.name }}
        </slot>
      </span>
    </template>

    <template v-else>
      <span
        v-if="showProgress && view.row.progress > 0"
        class="w-gantt__bar-progress"
        :style="{ transform: `scaleX(${view.row.progress / 100})` }"
        aria-hidden="true"
      />
      <span class="w-gantt__bar-content">
        <slot
          name="task"
          :task="view.row.task"
          :row="view.row"
          :start="start"
          :end="end"
          :progress="view.row.progress"
          :color="view.row.color"
          :dragging="dragging"
        >
          {{ view.row.task.name }}
        </slot>
      </span>
      <span
        v-if="showProgress && view.row.progress > 0 && view.layout.width > 110"
        class="w-gantt__bar-percent"
        aria-hidden="true"
      >
        {{ view.row.progress }}%
      </span>
    </template>

    <span
      v-if="canResize && view.layout.width >= 16"
      class="w-gantt__resize-handle is-start"
      data-w-gantt-handle="start"
      aria-hidden="true"
    />
    <span
      v-if="canResize && view.layout.width >= 16"
      class="w-gantt__resize-handle is-end"
      data-w-gantt-handle="end"
      aria-hidden="true"
    />
  </div>
</template>
