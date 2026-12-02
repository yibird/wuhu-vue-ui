<script setup lang="ts">
import type { GanttHeaderSegmentSlotProps, GanttView } from '../types'
import type { HeaderSegment } from '../utils/layout'

const props = defineProps<{
  view: GanttView
  sidebarWidth: number
  timelineWidth: number
  dayWidth: number
  taskCount: number
  taskHeaderText: string
  showWeekends: boolean
  primarySegments: HeaderSegment[]
  secondarySegments: HeaderSegment[]
}>()

defineSlots<{
  corner?: (props: { taskCount: number }) => unknown
  'header-primary'?: (props: GanttHeaderSegmentSlotProps) => unknown
  'header-secondary'?: (props: GanttHeaderSegmentSlotProps) => unknown
}>()

function secondaryClass(segment: HeaderSegment) {
  return {
    'is-weekend': props.showWeekends && segment.weekend,
    'is-current': segment.current,
  }
}
</script>

<template>
  <div class="w-gantt__header" role="row" :aria-rowindex="1">
    <div
      class="w-gantt__corner"
      :style="{ width: `${sidebarWidth}px` }"
      role="columnheader"
      :aria-colindex="1"
    >
      <slot name="corner" :task-count="taskCount">
        <span class="w-gantt__header-title">{{ taskHeaderText }}</span>
        <span class="w-gantt__header-count">{{ taskCount }}</span>
      </slot>
    </div>

    <div
      class="w-gantt__header-timeline"
      :style="{ width: `${timelineWidth}px` }"
      role="columnheader"
      :aria-colindex="2"
    >
      <div class="w-gantt__header-row w-gantt__header-row--primary">
        <div
          v-for="segment in primarySegments"
          :key="segment.key"
          class="w-gantt__header-cell"
          :style="{
            width: `${segment.width}px`,
            left: `${segment.startIndex * dayWidth}px`,
          }"
          :title="segment.label"
        >
          <slot name="header-primary" :segment="segment" :view="view">
            {{ segment.label }}
          </slot>
        </div>
      </div>

      <div class="w-gantt__header-row w-gantt__header-row--secondary">
        <div
          v-for="segment in secondarySegments"
          :key="segment.key"
          class="w-gantt__header-cell w-gantt__header-cell--secondary"
          :class="secondaryClass(segment)"
          :style="{
            width: `${segment.width}px`,
            left: `${segment.startIndex * dayWidth}px`,
          }"
        >
          <slot name="header-secondary" :segment="segment" :view="view">
            <span class="w-gantt__header-day">{{ segment.label }}</span>
            <span v-if="segment.sublabel" class="w-gantt__header-weekday">
              {{ segment.sublabel }}
            </span>
          </slot>
        </div>
      </div>
    </div>
  </div>
</template>
