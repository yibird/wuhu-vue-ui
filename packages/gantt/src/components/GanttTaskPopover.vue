<script setup lang="ts">
import { computed, type ComponentPublicInstance } from 'vue'
import type { GanttPopoverState } from '../composables/useGanttPopover'
import type { GanttPopoverSlotProps, GanttRow, GanttTask } from '../types'
import { dayDiff, isSameDay } from '../utils/date'

const props = defineProps<{
  state: GanttPopoverState | null
  row: GanttRow | null
  parentTask: GanttTask | null
  dependencyTasks: { id: string | number; name: string }[]
  formatDate: (date: Date) => string
  showProgress: boolean
  progressText: string
  registerPopoverRef: (el: Element | ComponentPublicInstance | null) => void
}>()

const emit = defineEmits<{
  close: []
}>()

defineSlots<{
  popover?: (props: GanttPopoverSlotProps) => unknown
  tooltip?: (props: GanttPopoverSlotProps) => unknown
  'popover-footer'?: (props: GanttPopoverSlotProps) => unknown
}>()

const isMilestone = computed(() => Boolean(props.row?.task.milestone) && !props.row?.hasChildren)

const durationDays = computed(() => {
  if (!props.row) return 0
  return Math.max(1, dayDiff(props.row.end, props.row.start) + 1)
})

const typeLabel = computed(() => {
  if (!props.row) return ''
  if (isMilestone.value) return '里程碑'
  if (props.row.hasChildren) return '任务组'
  return '任务'
})

const statusInfo = computed<{ label: string; tone: 'done' | 'active' | 'idle' | 'milestone' }>(
  () => {
    if (!props.row) return { label: '未开始', tone: 'idle' }
    if (isMilestone.value) return { label: '里程碑节点', tone: 'milestone' }
    if (props.row.progress >= 100) return { label: '已完成', tone: 'done' }
    if (props.row.progress > 0) return { label: '进行中', tone: 'active' }
    return { label: '未开始', tone: 'idle' }
  },
)

const dateRangeText = computed(() => {
  if (!props.row) return ''
  const start = props.formatDate(props.row.start)
  if (isSameDay(props.row.start, props.row.end)) return start
  return `${start} → ${props.formatDate(props.row.end)}`
})

const slotProps = computed<GanttPopoverSlotProps | null>(() => {
  const row = props.row
  if (!row) return null
  return {
    task: row.task,
    row,
    start: row.start,
    end: row.end,
    progress: row.progress,
    duration: durationDays.value,
    parent: props.parentTask,
    dependencies: props.dependencyTasks,
    close: () => emit('close'),
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="w-gantt-popover">
      <div
        v-if="state && row && slotProps"
        :ref="registerPopoverRef"
        class="w-gantt__popover"
        role="dialog"
        :aria-label="row.task.name"
        :data-placement="state.placement"
        :style="{ left: `${state.x}px`, top: `${state.y}px` }"
        @click.stop
      >
        <div class="w-gantt__popover-body">
          <slot v-if="$slots.popover" name="popover" v-bind="slotProps" />
          <slot v-else-if="$slots.tooltip" name="tooltip" v-bind="slotProps" />
          <template v-else>
            <div class="w-gantt__popover-header">
              <div class="w-gantt__popover-heading">
                <div class="w-gantt__popover-title">{{ row.task.name }}</div>
                <div class="w-gantt__popover-badges">
                  <span
                    class="w-gantt__popover-badge w-gantt__popover-badge--status"
                    :class="`w-gantt__popover-badge--${statusInfo.tone}`"
                  >
                    <span class="w-gantt__popover-badge-dot" aria-hidden="true" />
                    {{ statusInfo.label }}
                  </span>
                  <span class="w-gantt__popover-badge">{{ typeLabel }}</span>
                  <span
                    v-if="row.task.disabled"
                    class="w-gantt__popover-badge w-gantt__popover-badge--muted"
                  >
                    已禁用
                  </span>
                </div>
              </div>
              <button
                type="button"
                class="w-gantt__popover-close"
                aria-label="关闭任务详情"
                @click="emit('close')"
              >
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path
                    d="M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            </div>

            <div class="w-gantt__popover-summary">
              <div class="w-gantt__popover-schedule">
                <span class="w-gantt__popover-schedule-dates is-tabular">
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect
                      x="2.25"
                      y="3.25"
                      width="11.5"
                      height="10.5"
                      rx="2"
                      stroke="currentColor"
                      stroke-width="1.3"
                    />
                    <path
                      d="M5.25 1.75v2.5M10.75 1.75v2.5M2.25 6.5h11.5"
                      stroke="currentColor"
                      stroke-width="1.3"
                      stroke-linecap="round"
                    />
                  </svg>
                  {{ dateRangeText }}
                </span>
                <span class="w-gantt__popover-duration is-tabular">
                  {{ isMilestone ? '里程碑' : `${durationDays} 天` }}
                </span>
              </div>

              <div v-if="showProgress && !isMilestone" class="w-gantt__popover-progress">
                <span class="w-gantt__popover-progress-label">{{ progressText }}</span>
                <div class="w-gantt__popover-progress-track" aria-hidden="true">
                  <span
                    class="w-gantt__popover-progress-fill"
                    :style="{ width: `${row.progress}%`, background: row.color }"
                  />
                </div>
                <strong class="w-gantt__popover-progress-value is-tabular">
                  {{ row.progress }}%
                </strong>
              </div>
            </div>

            <dl
              v-if="
                row.task.assignee || parentTask || row.hasChildren || dependencyTasks.length > 0
              "
              class="w-gantt__popover-meta"
            >
              <div v-if="row.task.assignee" class="w-gantt__popover-row">
                <dt>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <circle cx="8" cy="5.5" r="2.5" stroke="currentColor" stroke-width="1.3" />
                    <path
                      d="M3.25 13.25c.6-2.2 2.4-3.5 4.75-3.5s4.15 1.3 4.75 3.5"
                      stroke="currentColor"
                      stroke-width="1.3"
                      stroke-linecap="round"
                    />
                  </svg>
                  负责人
                </dt>
                <dd class="w-gantt__popover-assignee">
                  <span class="w-gantt__popover-avatar" aria-hidden="true">
                    {{ row.task.assignee.slice(0, 1) }}
                  </span>
                  <span>{{ row.task.assignee }}</span>
                </dd>
              </div>

              <div v-if="parentTask" class="w-gantt__popover-row">
                <dt>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M2.25 4.5A1.5 1.5 0 0 1 3.75 3h2.6l1.3 1.5h4.6a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5h-8.5a1.5 1.5 0 0 1-1.5-1.5v-7Z"
                      stroke="currentColor"
                      stroke-width="1.3"
                      stroke-linejoin="round"
                    />
                  </svg>
                  所属分组
                </dt>
                <dd>{{ parentTask.name }}</dd>
              </div>

              <div v-if="row.hasChildren" class="w-gantt__popover-row">
                <dt>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M3 4.25h10M3 8h10M3 11.75h6.5"
                      stroke="currentColor"
                      stroke-width="1.3"
                      stroke-linecap="round"
                    />
                  </svg>
                  子任务
                </dt>
                <dd class="is-tabular">{{ row.task.children?.length ?? 0 }} 项</dd>
              </div>

              <div v-if="dependencyTasks.length > 0" class="w-gantt__popover-row is-stacked">
                <dt>
                  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M6.5 9.5 9.5 6.5M5.25 6.75l-1.5 1.5a2.12 2.12 0 1 0 3 3l1.5-1.5M7.75 4.25l1.5-1.5a2.12 2.12 0 0 1 3 3l-1.5 1.5"
                      stroke="currentColor"
                      stroke-width="1.3"
                      stroke-linecap="round"
                    />
                  </svg>
                  前置依赖
                </dt>
                <dd class="w-gantt__popover-deps">
                  <span
                    v-for="dep in dependencyTasks"
                    :key="String(dep.id)"
                    class="w-gantt__popover-dep"
                  >
                    {{ dep.name }}
                  </span>
                </dd>
              </div>
            </dl>

            <div v-if="$slots['popover-footer']" class="w-gantt__popover-footer">
              <slot name="popover-footer" v-bind="slotProps" />
            </div>
          </template>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
