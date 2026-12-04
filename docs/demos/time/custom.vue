<script setup lang="ts">
import { Time } from '@wuhu-vue-ui/time'

const now = Date.now()
const sample = now - 3 * 24 * 60 * 60_000

function formatter(date: Date, current: Date): string {
  const days = Math.round((current.getTime() - date.getTime()) / 86_400_000)
  return days === 0 ? '今天' : `${days} 天前（自定义）`
}

const titleFormat: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}
</script>

<template>
  <div class="list">
    <div>
      <span>自定义 formatter + titleFormat（悬停查看 title）：</span>
      <Time :time="sample" :now="now" :formatter="formatter" :title-format="titleFormat" />
    </div>
    <div>
      <span>关闭原生 title（showTitle="false"）：</span>
      <Time :time="sample" :now="now" :show-title="false" />
    </div>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
}

.list span {
  color: var(--w-color-text-secondary);
}
</style>
