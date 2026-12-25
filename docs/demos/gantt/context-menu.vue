<script setup lang="ts">
import { ref } from 'vue'
import { Gantt } from '@wuhu-vue-ui/gantt'
import type {
  GanttContextMenuItem,
  GanttContextMenuSelectEvent,
  GanttTask,
  GanttTaskId,
} from '@wuhu-vue-ui/gantt'
import { createGanttTasks, findGanttTask, useGanttSidebarWidth } from './shared'
import './demo.less'

const tasks = ref(createGanttTasks())
const sidebarWidth = useGanttSidebarWidth()
const selected = ref<GanttTaskId | null>(null)
const message = ref('在任务行或任务条上点击右键，打开操作菜单')

function contextMenuItems(task: GanttTask): GanttContextMenuItem[] {
  return [
    { key: 'detail', label: '查看详情', shortcut: 'Enter' },
    {
      key: 'complete',
      label: task.progress === 100 ? '已完成' : '标记完成',
      disabled: task.progress === 100,
    },
    { key: 'divider', divider: true },
    { key: 'delete', label: '删除任务', danger: true },
  ]
}

function handleContextMenuSelect(event: GanttContextMenuSelectEvent) {
  const { item, task } = event

  if (item.key === 'complete') {
    const target = findGanttTask(tasks.value, task.id)
    if (target) target.progress = 100
    message.value = `已将「${task.name}」标记为完成`
    return
  }

  message.value = `已选择「${item.label}」· ${task.name}`
}
</script>

<template>
  <div class="gantt-card">
    <Gantt
      v-model:selected="selected"
      :tasks="tasks"
      :sidebar-width="sidebarWidth"
      :context-menu-items="contextMenuItems"
      view="week"
      height="420px"
      locale="zh-CN"
      @context-menu-select="handleContextMenuSelect"
    />

    <div class="gantt-card__footer">
      <span>
        右键任务
        <strong>打开上下文菜单</strong>
      </span>
      <span class="hint">{{ message }}</span>
    </div>
  </div>
</template>
