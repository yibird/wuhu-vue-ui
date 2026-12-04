<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { formatRelativeTime, useRelativeTime } from '@wuhu-vue-ui/time'

const target = ref(Date.now() - 12_000)
const { relative, refresh, stop } = useRelativeTime({
  time: target,
  refreshInterval: 1000,
})

const staticText = formatRelativeTime(Date.now() - 2 * 60 * 60_000)
</script>

<template>
  <div class="wrap">
    <div class="bar">
      <span
        >useRelativeTime：<strong>{{ relative }}</strong></span
      >
      <Button @click="refresh">refresh()</Button>
      <Button @click="stop">stop()</Button>
    </div>
    <div class="static">formatRelativeTime 静态调用：{{ staticText }}</div>
  </div>
</template>

<style scoped>
.wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 14px;
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.static {
  color: var(--w-color-text-secondary);
  font-size: 13px;
}
</style>
