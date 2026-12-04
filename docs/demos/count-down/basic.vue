<script setup lang="ts">
import { CountDown } from '@wuhu-vue-ui/count-down'

// 距离当前时间 2 天 3 小时后
const target = Date.now() + (2 * 24 + 3) * 60 * 60 * 1000
</script>

<template>
  <div class="list">
    <div>固定时长（60 秒）：<CountDown :duration="60_000" /></div>
    <div>目标时间：<CountDown :target="target" format="DD 天 HH:mm:ss" /></div>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
}
</style>
