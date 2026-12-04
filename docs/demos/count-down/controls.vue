<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'antdv-next'
import { CountDown } from '@wuhu-vue-ui/count-down'

const timerRef = ref<InstanceType<typeof CountDown> | null>(null)
const status = ref('已就绪（未自动启动）')
</script>

<template>
  <div class="time">
    <CountDown
      ref="timerRef"
      :duration="10_000"
      :auto-start="false"
      :interval="50"
      format="mm:ss.SSS"
      @start="status = '运行中'"
      @pause="status = '已暂停'"
      @reset="status = '已重置'"
      @finish="status = '已结束'"
    />
  </div>

  <div class="bar">
    <Button type="primary" @click="timerRef?.start()">开始</Button>
    <Button @click="timerRef?.pause()">暂停</Button>
    <Button @click="timerRef?.reset()">重置</Button>
    <span class="tip">状态：{{ status }}</span>
  </div>
</template>

<style scoped>
.time {
  margin-bottom: 10px;
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tip {
  color: var(--w-color-text-secondary);
  font-size: 12px;
}
</style>
