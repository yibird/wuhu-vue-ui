<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button } from 'antdv-next'
import { Gantt } from '@wuhu-vue-ui/gantt'
import type { GanttTask, GanttTaskId } from '@wuhu-vue-ui/gantt'
import { createGanttTasks, formatDateValue, useGanttSidebarWidth } from './shared'
import './demo.less'

const tasks = createGanttTasks()
const sidebarWidth = useGanttSidebarWidth()
const selected = ref<GanttTaskId | null>(null)
const activeTask = ref<GanttTask | null>(null)
const lastEvent = ref<{ type: string; time: string } | null>(null)

const dependencies = computed(() => activeTask.value?.dependencies?.join(', ') || '—')

function formatDate(value: unknown): string {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(String(value))
  return Number.isNaN(date.getTime()) ? '—' : formatDateValue(date)
}

function handleTaskClick(task: GanttTask, event: MouseEvent) {
  activeTask.value = task
  lastEvent.value = {
    type: event.type,
    time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  }
}

function clear() {
  activeTask.value = null
  selected.value = null
  lastEvent.value = null
}
</script>

<template>
  <div class="gantt-panel-demo">
    <div class="gantt-card">
      <Gantt
        v-model:selected="selected"
        :tasks="tasks"
        :sidebar-width="sidebarWidth"
        view="week"
        height="420px"
        locale="zh-CN"
        @task-click="handleTaskClick"
      />
    </div>

    <aside class="gantt-task-panel" aria-live="polite">
      <template v-if="activeTask">
        <div class="gantt-task-panel__head">
          <div>
            <h3 class="gantt-task-panel__title">{{ activeTask.name }}</h3>
            <span class="gantt-task-panel__id">{{ activeTask.id }}</span>
          </div>
          <Button @click="clear">关闭</Button>
        </div>

        <dl class="gantt-task-panel__list">
          <div class="gantt-task-panel__row">
            <dt>类型</dt>
            <dd>
              {{ activeTask.milestone ? '里程碑' : activeTask.children?.length ? '分组' : '任务' }}
            </dd>
          </div>
          <div class="gantt-task-panel__row">
            <dt>起止</dt>
            <dd>{{ formatDate(activeTask.start) }} → {{ formatDate(activeTask.end) }}</dd>
          </div>
          <div class="gantt-task-panel__row">
            <dt>进度</dt>
            <dd>{{ activeTask.progress ?? 0 }}%</dd>
          </div>
          <div class="gantt-task-panel__row">
            <dt>负责人</dt>
            <dd>{{ activeTask.assignee ?? '—' }}</dd>
          </div>
          <div class="gantt-task-panel__row">
            <dt>依赖</dt>
            <dd>{{ dependencies }}</dd>
          </div>
        </dl>

        <p class="gantt-task-panel__event">
          已触发 <code>task-click</code>
          <template v-if="lastEvent"> · {{ lastEvent.type }} · {{ lastEvent.time }}</template>
        </p>
      </template>

      <div v-else class="gantt-task-panel__empty">
        <strong>点击任务条查看详情</strong>
        <p>组件会触发 <code>task-click</code>，右侧同步展示对应任务的面板。</p>
      </div>
    </aside>
  </div>
</template>
