<script setup lang="ts">
import { CountDown, formatCountdown } from '@wuhu-vue-ui/count-down'
import type { CountDownState } from '@wuhu-vue-ui/count-down'

function customFormat(state: CountDownState) {
  return `剩余 ${state.minutes} 分 ${state.seconds} 秒`
}
</script>

<template>
  <div class="list">
    <div>字符串令牌：<CountDown :duration="95_000" format="mm 分 ss 秒" /></div>
    <div>函数格式化：<CountDown :duration="95_000" :format="customFormat" /></div>
    <div>工具函数静态格式化：{{ formatCountdown(3_723_000, 'HH:mm:ss') }}</div>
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
