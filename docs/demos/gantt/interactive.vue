<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Segmented } from 'antdv-next'
import { Gantt } from '@wuhu-vue-ui/gantt'
import type { GanttTaskId, GanttTaskUpdateEvent, GanttView } from '@wuhu-vue-ui/gantt'
import { createGanttTasks, findGanttTask, formatDateValue, useGanttSidebarWidth } from './shared'
import './demo.less'

const tasks = ref(createGanttTasks())
const view = ref<GanttView>('week')
const views: { label: string; value: GanttView }[] = [
  { label: '日', value: 'day' },
  { label: '周', value: 'week' },
  { label: '月', value: 'month' },
]
const selected = ref<GanttTaskId | null>('components')
const message = ref('')
const sidebarWidth = useGanttSidebarWidth()

const selectedName = computed(
  () => findGanttTask(tasks.value, selected.value ?? '')?.name ?? '未选择',
)

function handleTaskUpdate(event: GanttTaskUpdateEvent) {
  const task = findGanttTask(tasks.value, event.task.id)
  if (!task) return
  task.start = formatDateValue(event.start)
  task.end = formatDateValue(event.end)
  message.value = `${task.name} 已调整为 ${formatDateValue(event.start)} → ${formatDateValue(event.end)}`
}
</script>

<template>
  <div class="gantt-card">
    <Gantt
      v-model:selected="selected"
      :tasks="tasks"
      :view="view"
      :sidebar-width="sidebarWidth"
      height="620px"
      locale="zh-CN"
      @task-update="handleTaskUpdate"
    >
      <template #toolbar="{ scrollToToday }">
        <div class="gantt-toolbar">
          <Segmented v-model:value="view" :options="views" />
          <Button @click="scrollToToday">定位今天</Button>
          <span class="gantt-toolbar__hint">拖动任务条调整日期，拖拽两端调整工期</span>
        </div>
      </template>
    </Gantt>

    <div class="gantt-card__footer">
      <span>
        当前选中
        <strong>{{ selectedName }}</strong>
      </span>
      <span v-if="message" class="gantt-card__update">{{ message }}</span>
      <span v-else class="hint">依赖箭头由 dependencies 自动生成</span>
    </div>
  </div>
</template>
