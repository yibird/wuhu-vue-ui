<script setup lang="ts">
import { Gantt } from '@wuhu-vue-ui/gantt'
import { createGanttTasks, useGanttSidebarWidth } from './shared'
import './demo.less'

const tasks = createGanttTasks()
const sidebarWidth = useGanttSidebarWidth()
</script>

<template>
  <div class="gantt-card">
    <Gantt
      :tasks="tasks"
      view="month"
      :sidebar-width="sidebarWidth"
      height="340px"
      locale="zh-CN"
      readonly
      :scroll-to-today="false"
    />
  </div>
</template>
