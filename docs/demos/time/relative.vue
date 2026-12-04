<script setup lang="ts">
import { Time } from '@wuhu-vue-ui/time'

const now = Date.now()
const rows = [
  { label: '刚刚', time: now },
  { label: '10 分钟前', time: now - 10 * 60_000 },
  { label: '昨天', time: now - 24 * 60 * 60_000 },
  { label: '上个月', time: now - 35 * 24 * 60 * 60_000 },
  { label: '5 分钟后（未来时间）', time: now + 5 * 60_000 },
  { label: '无效或空值', time: null },
]
</script>

<template>
  <ul class="list">
    <li v-for="row in rows" :key="row.label">
      <span class="label">{{ row.label }}</span>
      <Time :time="row.time" :now="now" empty-text="暂无时间" />
    </li>
  </ul>
</template>

<style scoped>
.list {
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--w-color-border);
  border-radius: 8px;
}

.list li {
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  border-top: 1px solid var(--w-color-border-subtle);
  font-size: 13px;
}

.list li:first-child {
  border-top: 0;
}

.label {
  color: var(--w-color-text-secondary);
}
</style>
